/* Carbon 10086 — theme embedded legacy realtime SVG charts (load / traffic / connections).
 * The legacy pages load their plots as <embed src="...svg">, so page-level CSS
 * cannot reach the SVG internals. Inject a small stylesheet into the same-origin
 * SVG document, follow appearance changes, and fit cached coordinates to the
 * current embed width without touching the firmware's polling logic.
 *
 * The load chart gets a dedicated Carbon renderer: the stock SVG fills three
 * overlapping red/orange/yellow areas to the baseline, which turns muddy.
 * We keep the stock <polyline> data as the data source, hide the raw drawing,
 * and paint a padded, smoothed line chart with a single soft gradient area. */
(function (window, document) {
	'use strict';

	var body = document.body;
	if (!body || !/(?:^|-)status-realtime(?:-|$)/.test(body.getAttribute('data-page') || '')) return;
	var view = document.getElementById('view');
	if (!view) return;

	var embeds = Array.prototype.slice.call(view.querySelectorAll('embed[src$=".svg"], embed#bwsvg, embed#iwsvg, embed#iwsvg2'));
	if (!embeds.length) return;

	var SVGNS = 'http://www.w3.org/2000/svg';
	var SERIES = {
		load01: '--cb-blue',
		load05: '--cb-green',
		load15: '--cb-purple',
		rx: '--cb-blue',
		tx: '--cb-green',
		tcp: '--cb-green',
		udp: '--cb-blue',
		other: '--cb-red',
		rssi: '--cb-blue',
		noise: '--cb-red',
		rate: '--cb-green'
	};
	var OBS_OPTS = {
		childList: true,
		subtree: true,
		attributes: true,
		attributeFilter: ['points', 'x', 'y'],
		characterData: true
	};

	function cssVar(cs, name, fallback) {
		var v = cs.getPropertyValue(name);
		return (v && v.trim()) || fallback;
	}

	function buildSvgCss() {
		var cs = window.getComputedStyle(document.documentElement);
		var sep = cssVar(cs, '--cb-sep', 'rgba(15,23,42,.07)');
		var strong = cssVar(cs, '--cb-border-strong', 'rgba(15,23,42,.16)');
		var text = cssVar(cs, '--cb-text-2', 'rgba(26,31,54,.62)');
		var font = cssVar(cs, '--cb-font', 'sans-serif');
		var card = cssVar(cs, '--cb-card-solid', '#ffffff');
		var out = [
			'html, body { background: transparent !important; margin: 0; }',
			/* Standalone SVG documents inside <embed> sit on an opaque white
			 * plugin canvas in Chromium, so paint the themed surface explicitly. */
			'svg { background: ' + card + ' !important; }',
			'line { stroke: ' + sep + ' !important; stroke-width: 1 !important; }',
			'text { fill: ' + text + ' !important; font-family: ' + font + ' !important; font-size: 10.5px !important; }',
			'polyline { fill-opacity: .16 !important; stroke-width: 1.7 !important; stroke-linecap: round !important; stroke-linejoin: round !important; }',
			'svg.cb-load > line, svg.cb-load > text, svg.cb-load > polyline { display: none !important; }',
			'.cbLoadBase { stroke: ' + strong + ' !important; }'
		];
		Object.keys(SERIES).forEach(function (id) {
			var color = cssVar(cs, SERIES[id], '#3b82f6');
			out.push('#' + id + ' { fill: ' + color + ' !important; stroke: ' + color + ' !important; }');
		});
		return out.join('\n');
	}

	var items = [];
	var raf = window.requestAnimationFrame ? window.requestAnimationFrame.bind(window) : function (fn) { return window.setTimeout(fn, 16); };

	function syncAppearance() {
		var css = buildSvgCss();
		items.forEach(function (state) {
			if (state.styleEl) state.styleEl.textContent = css;
		});
		items.forEach(function (state) {
			if (state.isLoad) renderLoad(state);
		});
	}

	function schedule(state) {
		if (state.pending) return;
		state.pending = true;
		raf(function () {
			state.pending = false;
			if (state.isLoad) renderLoad(state);
			else fit(state);
		});
	}

	function fit(state) {
		var doc = state.doc;
		var embed = state.embed;
		if (!doc || !doc.documentElement) return;
		var targetW = embed.clientWidth;
		var targetH = embed.clientHeight;
		if (targetW < 20 || targetH < 20) return;

		var children = doc.documentElement.children;
		var cachedW = 0;
		var i, el;
		for (i = 0; i < children.length; i++) {
			el = children[i];
			if (el.localName === 'polyline' && el.points && el.points.numberOfItems > 1) {
				var x = el.points.getItem(el.points.numberOfItems - 1).x;
				if (x > cachedW) cachedW = x;
			}
		}
		if (!(cachedW > 0)) return;

		var baseH = state.baseH > 0 ? state.baseH : targetH;
		var sx = targetW / cachedW;
		var sy = targetH / baseH;
		if (!isFinite(sx) || sx <= 0) sx = 1;
		if (!isFinite(sy) || sy <= 0) sy = 1;

		for (i = 0; i < children.length; i++) {
			el = children[i];
			var tag = el.localName;
			if (tag === 'polyline') {
				el.setAttribute('transform', 'scale(' + sx + ' ' + sy + ')');
				el.setAttribute('vector-effect', 'non-scaling-stroke');
			} else if (tag === 'line') {
				var x1 = el.getAttribute('x1');
				var x2 = el.getAttribute('x2');
				if (x1 !== null && x1 === x2) {
					el.setAttribute('transform', 'scale(' + sx + ' 1)');
					el.setAttribute('vector-effect', 'non-scaling-stroke');
				}
			} else if (tag === 'text' && !el.id) {
				var tx = (el.x && el.x.baseVal && el.x.baseVal.numberOfItems) ? el.x.baseVal.getItem(0).value : 0;
				el.setAttribute('transform', 'translate(' + (tx * (sx - 1)) + ' 0)');
			}
		}
	}

	/* ---------- custom load chart ---------- */

	function svgEl(doc, tag, attrs) {
		var el = doc.createElementNS(SVGNS, tag);
		if (attrs) {
			Object.keys(attrs).forEach(function (k) {
				if (attrs[k] !== undefined && attrs[k] !== null) el.setAttribute(k, attrs[k]);
			});
		}
		return el;
	}
	function num(v, digits) {
		var s = Number(v).toFixed(digits == null ? 1 : digits);
		return s.replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1');
	}
	function palette() {
		var cs = window.getComputedStyle(document.documentElement);
		return {
			blue: cssVar(cs, '--cb-blue', '#3b82f6'),
			green: cssVar(cs, '--cb-green', '#16a34a'),
			purple: cssVar(cs, '--cb-purple', '#8b5cf6')
		};
	}

	function parsePoly(poly) {
		if (!poly) return null;
		var raw = (poly.getAttribute('points') || '').replace(/^\s+|\s+$/g, '');
		if (!raw) return null;
		var toks = raw.split(/\s+/);
		if (toks.length < 5) return null;
		function pair(tok) {
			var p = tok.split(',');
			var x = parseFloat(p[0]);
			var y = parseFloat(p[1]);
			if (!isFinite(x) || !isFinite(y)) return null;
			return { x: x, y: y };
		}
		var closeEnd = pair(toks[toks.length - 2]);
		var baseline = pair(toks[toks.length - 1]);
		if (!closeEnd || !baseline || !(closeEnd.x > 0) || !(baseline.y > 0)) return null;
		var pts = [];
		for (var i = 1; i < toks.length - 2; i++) {
			var p = pair(toks[i]);
			if (!p) return null;
			pts.push(p);
		}
		if (!pts.length) return null;
		pts.push({ x: closeEnd.x, y: closeEnd.y });
		return { pts: pts, srcW: closeEnd.x, srcH: baseline.y };
	}

	/* Drop the prefilled zero prefix so the line starts where real data begins. */
	function trimFlat(series) {
		if (!series) return null;
		var pts = series.pts;
		var i = 0;
		while (i < pts.length && pts[i].y >= series.srcH - 0.01) i++;
		if (i >= pts.length) return null;
		return { pts: pts.slice(i), srcW: series.srcW, srcH: series.srcH };
	}

	function mapSeries(series, box) {
		if (!series) return null;
		var pts = [];
		for (var i = 0; i < series.pts.length; i++) {
			var p = series.pts[i];
			pts.push({
				x: box.l + (p.x / series.srcW) * box.w,
				y: box.t + (p.y / series.srcH) * box.h
			});
		}
		return pts;
	}

	function smoothD(pts) {
		if (!pts.length) return '';
		var d = 'M' + num(pts[0].x) + ',' + num(pts[0].y);
		if (pts.length === 1) return d;
		if (pts.length === 2) return d + 'L' + num(pts[1].x) + ',' + num(pts[1].y);
		for (var i = 1; i < pts.length - 1; i++) {
			var mx = (pts[i].x + pts[i + 1].x) / 2;
			var my = (pts[i].y + pts[i + 1].y) / 2;
			d += 'Q' + num(pts[i].x) + ',' + num(pts[i].y) + ' ' + num(mx) + ',' + num(my);
		}
		var last = pts[pts.length - 1];
		return d + 'L' + num(last.x) + ',' + num(last.y);
	}

	function renderLoad(state) {
		var doc = state.doc;
		var embed = state.embed;
		if (!doc || !doc.documentElement) return;
		var rootEl = doc.documentElement;
		var obs = state.observer;
		if (obs) obs.disconnect();

		try {
			var oldLayer = doc.getElementById('cbLoadLayer');
			if (oldLayer && oldLayer.parentNode) oldLayer.parentNode.removeChild(oldLayer);
			var oldDefs = doc.getElementById('cbLoadDefs');
			if (oldDefs && oldDefs.parentNode) oldDefs.parentNode.removeChild(oldDefs);

			var W = embed.clientWidth;
			var H = embed.clientHeight;
			if (W < 60 || H < 60) return;

			var s01 = trimFlat(parsePoly(doc.getElementById('load01')));
			var s05 = trimFlat(parsePoly(doc.getElementById('load05')));
			var s15 = trimFlat(parsePoly(doc.getElementById('load15')));
			if (!s01 && !s05 && !s15) return;

			var plotL = 46;
			var plotR = W - 14;
			var plotT = 26;
			var plotB = H - 14;
			var plotW = plotR - plotL;
			var plotH = plotB - plotT;
			if (plotW < 80 || plotH < 50) return;

			var pal = palette();
			var box = { l: plotL, t: plotT, w: plotW, h: plotH };
			var m01 = mapSeries(s01, box);
			var m05 = mapSeries(s05, box);
			var m15 = mapSeries(s15, box);

			var baseSeries = s01 || s05 || s15;
			var baseW = baseSeries.srcW;

			var defs = svgEl(doc, 'defs', { id: 'cbLoadDefs' });
			var grad = svgEl(doc, 'linearGradient', { id: 'cbLoadArea', x1: '0', y1: '0', x2: '0', y2: '1' });
			grad.appendChild(svgEl(doc, 'stop', { offset: '0%', 'stop-color': pal.blue, 'stop-opacity': '0.24' }));
			grad.appendChild(svgEl(doc, 'stop', { offset: '68%', 'stop-color': pal.blue, 'stop-opacity': '0.05' }));
			grad.appendChild(svgEl(doc, 'stop', { offset: '100%', 'stop-color': pal.blue, 'stop-opacity': '0' }));
			defs.appendChild(grad);

			var g = svgEl(doc, 'g', { id: 'cbLoadLayer' });

			function text(content, x, y, anchor) {
				var t = svgEl(doc, 'text', { x: num(x), y: num(y), 'text-anchor': anchor || 'start' });
				t.textContent = content;
				return t;
			}
			function line(x1, y1, x2, y2, cls, dash) {
				var l = svgEl(doc, 'line', {
					x1: num(x1), y1: num(y1), x2: num(x2), y2: num(y2),
					'stroke-dasharray': dash || undefined
				});
				if (cls) l.setAttribute('class', cls);
				return l;
			}

			/* time labels exist on the stock SVG above the plot */
			var timeMarks = [];
			var kids = rootEl.children;
			for (var k = 0; k < kids.length; k++) {
				var kid = kids[k];
				if (kid.localName === 'text' && !kid.id) {
					var tt = (kid.textContent || '').replace(/^\s+|\s+$/g, '');
					var tx = parseFloat(kid.getAttribute('x'));
					if (tt && isFinite(tx)) timeMarks.push({ label: tt, x: tx - 5 });
				}
			}

			/* horizontal grid + y labels (from stock label texts) */
			var txt25 = ((doc.getElementById('label_25') || {}).textContent || '').replace(/^\s+|\s+$/g, '');
			var txt50 = ((doc.getElementById('label_50') || {}).textContent || '').replace(/^\s+|\s+$/g, '');
			var txt75 = ((doc.getElementById('label_75') || {}).textContent || '').replace(/^\s+|\s+$/g, '');
			var yLabels = {};
			var n75 = parseFloat(txt75);
			if (isFinite(n75) && n75 >= 0) {
				yLabels[0] = (n75 / 0.75).toFixed(2);
				yLabels[0.25] = txt75;
				if (isFinite(parseFloat(txt50))) yLabels[0.5] = txt50;
				if (isFinite(parseFloat(txt25))) yLabels[0.75] = txt25;
				yLabels[1] = '0';
			}
			[0, 0.25, 0.5, 0.75, 1].forEach(function (frac) {
				var gy = plotT + plotH * frac;
				g.appendChild(line(plotL, gy, plotR, gy, frac === 1 ? 'cbLoadBase' : null));
				if (yLabels[frac] !== undefined) {
					g.appendChild(text(yLabels[frac], plotL - 8, gy + 3.5, 'end'));
				}
			});

			/* vertical dashed guides + top time labels */
			timeMarks.forEach(function (tm) {
				var mx = plotL + (Math.max(0, Math.min(baseW, tm.x)) / baseW) * plotW;
				if (mx > plotL + 6 && mx < plotR - 6) {
					g.appendChild(line(mx, plotT, mx, plotB, null, '2 5'));
				}
				var lx = mx + 6;
				var anchor = 'start';
				if (lx + 26 > plotR) {
					lx = mx - 6;
					anchor = 'end';
				}
				g.appendChild(text(tm.label, lx, plotT - 10, anchor));
			});

			/* soft gradient area under the 1-minute series */
			if (m01 && m01.length > 1) {
				var areaD = smoothD(m01);
				areaD += 'L' + num(m01[m01.length - 1].x) + ',' + num(plotB)
					+ 'L' + num(m01[0].x) + ',' + num(plotB) + 'Z';
				g.appendChild(svgEl(doc, 'path', { d: areaD, fill: 'url(#cbLoadArea)', stroke: 'none' }));
			}

			function stroke(pts, color, width) {
				if (!pts || !pts.length) return;
				g.appendChild(svgEl(doc, 'path', {
					d: smoothD(pts),
					fill: 'none',
					stroke: color,
					'stroke-width': width,
					'stroke-linecap': 'round',
					'stroke-linejoin': 'round'
				}));
			}
			stroke(m15, pal.purple, 1.7);
			stroke(m05, pal.green, 1.9);
			stroke(m01, pal.blue, 2.3);

			function dot(pts, color) {
				if (!pts || !pts.length) return;
				var p = pts[pts.length - 1];
				g.appendChild(svgEl(doc, 'circle', { cx: num(p.x), cy: num(p.y), r: '3.2', fill: color }));
			}
			dot(m15, pal.purple);
			dot(m05, pal.green);
			dot(m01, pal.blue);

			rootEl.appendChild(defs);
			rootEl.appendChild(g);
		} finally {
			if (obs) obs.observe(rootEl, OBS_OPTS);
		}
	}

	function attach(embed) {
		var state = { embed: embed, doc: null, styleEl: null, baseH: 0, pending: false, isLoad: false, observer: null };

		function ready() {
			if (state.doc) return true;
			var doc = null;
			try {
				doc = embed.getSVGDocument ? embed.getSVGDocument() : embed.contentDocument;
			} catch (e) {
				doc = null;
			}
			if (!doc || !doc.documentElement) return false;

			state.doc = doc;
			state.baseH = embed.clientHeight || 0;
			var rootEl = doc.documentElement;
			state.isLoad = !!doc.getElementById('load01');
			if (state.isLoad) {
				var cls = rootEl.getAttribute('class') || '';
				if ((' ' + cls + ' ').indexOf(' cb-load ') === -1) rootEl.setAttribute('class', (cls + ' cb-load').replace(/^\s+/, ''));
			}

			var styleEl = doc.createElementNS(SVGNS, 'style');
			styleEl.setAttribute('type', 'text/css');
			styleEl.textContent = buildSvgCss();
			rootEl.appendChild(styleEl);
			state.styleEl = styleEl;

			if (window.MutationObserver) {
				var obs = new MutationObserver(function () { schedule(state); });
				state.observer = obs;
				obs.observe(rootEl, OBS_OPTS);
			}

			items.push(state);
			schedule(state);
			return true;
		}

		if (!ready()) {
			embed.addEventListener('load', function () { ready(); });
			var tries = 0;
			var timer = window.setInterval(function () {
				if (state.doc || ++tries > 120) {
					window.clearInterval(timer);
					return;
				}
				ready();
			}, 100);
		}
	}

	embeds.forEach(attach);

	var resizePending = false;
	function scheduleAll() {
		if (resizePending) return;
		resizePending = true;
		raf(function () {
			resizePending = false;
			items.forEach(function (state) { schedule(state); });
		});
	}
	window.addEventListener('resize', scheduleAll, { passive: true });
	if (window.ResizeObserver) {
		var ro = new ResizeObserver(scheduleAll);
		embeds.forEach(function (embed) { ro.observe(embed); });
	}

	if (window.MutationObserver) {
		new MutationObserver(syncAppearance).observe(document.documentElement, {
			attributes: true, attributeFilter: ['data-darkmode', 'data-appearance']
		});
	}
})(window, document);
