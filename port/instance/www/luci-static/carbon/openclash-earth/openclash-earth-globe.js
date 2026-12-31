/* Carbon 10086 OpenClash Earth — offline Canvas 2D orthographic globe.
   Depends on bundled d3-geo (window.d3), topojson-client (window.topojson)
   and the Natural Earth 110m world-atlas TopoJSON passed in opts.world. */
(function () {
	'use strict';

	function create(wrap, canvas, opts) {
		if (!window.d3 || !window.topojson) throw new Error('globe libraries missing');
		var d3 = window.d3;
		var topojson = window.topojson;
		var ctx = canvas.getContext('2d');
		if (!ctx) throw new Error('canvas 2d unavailable');

		var world = opts.world;
		var landFeature = world.objects.land ? topojson.feature(world, world.objects.land) : topojson.feature(world, world.objects.countries);
		var borders = topojson.mesh(world, world.objects.countries, function (a, b) { return a !== b; });
		var sphere = { type: 'Sphere' };
		var graticule = d3.geoGraticule10();
		var projection = d3.geoOrthographic().clipAngle(90).precision(0.5);
		var path = d3.geoPath(projection, ctx);

		var DEG = Math.PI / 180;
		var MIN_ZOOM = 1;
		var MAX_ZOOM = 3.6;
		var CLUSTER_ZOOM = 1.6;
		var HOME = { lon: 105, lat: 22, zoom: 1 };
		var reduced = !!opts.reducedMotion;

		var W = 0, H = 0, dpr = 1, baseScale = 100;
		var center = { lon: HOME.lon, lat: HOME.lat };
		var zoom = HOME.zoom;
		var theme = {};
		var markers = [];
		var markerState = { currentKey: null, focusKey: null };
		var hits = [];
		var hover = null;
		var active = false;
		var autoRotate = false;
		var rafId = 0;
		var lastFrame = 0;
		var autoPauseUntil = 0;
		var autoTimer = 0;
		var fly = null;
		var inertia = { x: 0, y: 0 };
		var drag = null;
		var pointers = {};
		var pinch = null;
		var stars = [];

		/* Live effects driven by the card: an automatic latency sweep over all
		   markers, a ping on the single node being probed, and a short result
		   flash when a probe finishes. All are skipped for reduced motion. */
		var fx = { scanning: false, testKey: null, flash: null };
		var frameNow = 0;

		var tooltip = document.createElement('div');
		tooltip.className = 'oce-tooltip';
		tooltip.hidden = true;
		var tipTitle = document.createElement('b');
		var tipMeta = document.createElement('small');
		var tipHint = document.createElement('small');
		tooltip.appendChild(tipTitle);
		tooltip.appendChild(tipMeta);
		tooltip.appendChild(tipHint);
		wrap.appendChild(tooltip);

		var pulse = document.createElement('div');
		pulse.className = 'oce-pulse';
		pulse.hidden = true;
		wrap.appendChild(pulse);

		(function makeStars() {
			var seed = 20261231;
			function rnd() {
				seed = (seed * 1664525 + 1013904223) >>> 0;
				return seed / 4294967296;
			}
			for (var i = 0; i < 110; i++) {
				stars.push({
					x: rnd(), y: rnd(),
					r: 0.35 + rnd() * 1.05,
					a: 0.18 + rnd() * 0.58
				});
			}
		})();

		function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
		function normLon(v) { return ((v + 180) % 360 + 360) % 360 - 180; }
		function isDark() {
			try { return !!opts.isDark(); } catch (e) { return false; }
		}

		function readTheme() {
			var cs = window.getComputedStyle(wrap);
			function cv(n, f) {
				var v = cs.getPropertyValue(n);
				v = v && v.trim ? v.trim() : '';
				return v || f;
			}
			var dark = isDark();
			theme = {
				accent: cv('--oce-accent', '#0a84ff'),
				accent2: cv('--oce-accent-2', '#5e5ce6'),
				accentInk: cv('--oce-accent-ink', '#ffffff'),
				ok: cv('--oce-ok', '#1f8a3b'),
				okInk: cv('--oce-ok-ink', dark ? '#04240f' : '#ffffff'),
				warn: cv('--oce-warn', '#b25e00'),
				bad: cv('--oce-bad', '#d70015'),
				idle: cv('--oce-idle', '#8e8e93'),
				ocean1: cv('--oce-ocean-1', dark ? '#16335c' : '#dcecff'),
				ocean2: cv('--oce-ocean-2', dark ? '#081221' : '#a9c9f2'),
				land: cv('--oce-land', dark ? '#1e2d44' : '#f6f7f9'),
				landStroke: cv('--oce-land-stroke', dark ? '#6f90b5' : '#93a8c1'),
				borderLine: cv('--oce-border-line', dark ? 'rgba(147,197,253,0.24)' : 'rgba(60,90,130,0.22)'),
				graticule: cv('--oce-graticule', dark ? 'rgba(147,197,253,0.15)' : 'rgba(60,90,130,0.14)'),
				rim: cv('--oce-rim', dark ? 'rgba(125,211,252,0.40)' : 'rgba(70,110,160,0.35)'),
				markerRing: cv('--oce-marker-ring', dark ? '#0d1320' : '#ffffff'),
				text: cv('--oce-text', dark ? '#f5f5f7' : '#1d1d1f'),
				muted: cv('--oce-muted', dark ? '#a1a1aa' : '#6e6e73'),
				font: cs.fontFamily || 'sans-serif',
				labelHalo: dark ? 'rgba(8,14,24,0.88)' : 'rgba(255,255,255,0.94)'
			};
		}

		function hexToRgba(color, alpha) {
			var c = String(color || '').trim();
			var m = c.match(/^#([0-9a-f]{3})$/i);
			if (m) {
				return 'rgba(' + parseInt(m[1].charAt(0) + m[1].charAt(0), 16) + ',' +
					parseInt(m[1].charAt(1) + m[1].charAt(1), 16) + ',' +
					parseInt(m[1].charAt(2) + m[1].charAt(2), 16) + ',' + alpha + ')';
			}
			m = c.match(/^#([0-9a-f]{6})$/i);
			if (m) {
				return 'rgba(' + parseInt(m[1].slice(0, 2), 16) + ',' +
					parseInt(m[1].slice(2, 4), 16) + ',' +
					parseInt(m[1].slice(4, 6), 16) + ',' + alpha + ')';
			}
			m = c.match(/^rgba?\(([^)]+)\)$/i);
			if (m) {
				var parts = m[1].split(',');
				if (parts.length >= 3) {
					return 'rgba(' + parts[0].trim() + ',' + parts[1].trim() + ',' + parts[2].trim() + ',' + alpha + ')';
				}
			}
			return 'rgba(10,132,255,' + alpha + ')';
		}

		function applyProjection() {
			projection.rotate([-center.lon, -center.lat, 0]);
			projection.scale(baseScale * zoom);
			projection.translate([W / 2, H / 2]);
		}

		function resize() {
			var rect = wrap.getBoundingClientRect();
			var w = Math.round(rect.width);
			var h = Math.round(rect.height);
			if (w < 20 || h < 20) return false;
			var ndpr = Math.min(2, window.devicePixelRatio || 1);
			if (w === W && h === H && ndpr === dpr) return false;
			W = w;
			H = h;
			dpr = ndpr;
			canvas.width = Math.max(1, Math.round(W * dpr));
			canvas.height = Math.max(1, Math.round(H * dpr));
			baseScale = Math.min(W, H) * 0.42;
			render();
			return true;
		}

		function geoDist(m) {
			return d3.geoDistance([m.lon, m.lat], [center.lon, center.lat]);
		}

		function healthColor(h) {
			if (h === 'ok') return theme.ok;
			if (h === 'warn') return theme.warn;
			if (h === 'bad') return theme.bad;
			return theme.idle;
		}

		function vecOf(lon, lat) {
			var l = lon * DEG, p = lat * DEG;
			return [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)];
		}

		function avgCenter(list) {
			var x = 0, y = 0, z = 0;
			list.forEach(function (m) {
				var w = Math.max(1, m.count || 1);
				var v = vecOf(m.lon, m.lat);
				x += v[0] * w; y += v[1] * w; z += v[2] * w;
			});
			var len = Math.sqrt(x * x + y * y + z * z);
			if (len < 1e-6) return { lon: list[0].lon, lat: list[0].lat };
			return { lon: Math.atan2(y, x) / DEG, lat: Math.asin(clamp(z / len, -1, 1)) / DEG };
		}

		function buildItems() {
			var visible = [];
			markers.forEach(function (m) {
				if (m.lat == null || m.lon == null) return;
				var d = geoDist(m);
				if (d > Math.PI / 2 - 0.025) return;
				var pt = projection([m.lon, m.lat]);
				if (!pt || !isFinite(pt[0]) || !isFinite(pt[1])) return;
				if (pt[0] < -30 || pt[0] > W + 30 || pt[1] < -30 || pt[1] > H + 30) return;
				var edge = Math.PI / 2 - d;
				visible.push({
					m: m, x: pt[0], y: pt[1],
					alpha: clamp(edge / 0.16, 0.28, 1),
					r: clamp(4.2 + Math.sqrt(Math.max(1, m.count || 1)) * 1.25, 5.2, 15) * (0.88 + zoom * 0.1)
				});
			});

			if (zoom >= CLUSTER_ZOOM) {
				return visible.map(function (it) {
					return {
						kind: 'region', id: 'r:' + it.m.key, x: it.x, y: it.y, r: it.r,
						alpha: it.alpha, m: it.m, count: it.m.count || 1,
						isCurrent: !!it.m.isCurrent, keys: [it.m.key]
					};
				});
			}

			var sorted = visible.slice().sort(function (a, b) {
				return (b.m.count || 0) - (a.m.count || 0) || String(a.m.name).localeCompare(String(b.m.name));
			});
			var groups = [];
			sorted.forEach(function (it) {
				var found = null;
				for (var i = 0; i < groups.length; i++) {
					var g = groups[i];
					if (Math.hypot(it.x - g.x, it.y - g.y) < 36) { found = g; break; }
				}
				if (found) found.members.push(it);
				else groups.push({ x: it.x, y: it.y, members: [it] });
			});
			var out = [];
			groups.forEach(function (g) {
				if (g.members.length === 1) {
					var one = g.members[0];
					out.push({
						kind: 'region', id: 'r:' + one.m.key, x: one.x, y: one.y, r: one.r,
						alpha: one.alpha, m: one.m, count: one.m.count || 1,
						isCurrent: !!one.m.isCurrent, keys: [one.m.key]
					});
					return;
				}
				var total = 0, best = null, cur = false, sx = 0, sy = 0, sw = 0;
				var keys = [];
				g.members.forEach(function (it) {
					var c = Math.max(1, it.m.count || 1);
					total += c;
					if (it.m.best != null && (best == null || it.m.best < best)) best = it.m.best;
					if (it.m.isCurrent) cur = true;
					sx += it.x * c; sy += it.y * c; sw += c;
					keys.push(it.m.key);
				});
				keys.sort();
				var ctr = avgCenter(g.members.map(function (it) { return it.m; }));
				out.push({
					kind: 'cluster', id: 'g:' + keys.join(','),
					x: sx / sw, y: sy / sw,
					r: clamp(10 + Math.sqrt(total) * 0.95, 12, 22),
					alpha: 1, count: total, regions: g.members.length, best: best,
					isCurrent: cur, keys: keys,
					members: g.members.map(function (it) { return it.m; }),
					center: ctr
				});
			});
			return out;
		}

		function drawStars() {
			if (!isDark()) return;
			for (var i = 0; i < stars.length; i++) {
				var s = stars[i];
				ctx.globalAlpha = s.a;
				ctx.fillStyle = '#ffffff';
				ctx.beginPath();
				ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
				ctx.fill();
			}
			ctx.globalAlpha = 1;
		}

		function drawGlobeSurface(radius) {
			var cx = W / 2, cy = H / 2;
			// Atmosphere halo
			var haloR = radius * 1.14;
			var halo = ctx.createRadialGradient(cx, cy, radius * 0.9, cx, cy, haloR);
			halo.addColorStop(0, hexToRgba(theme.accent, 0.32));
			halo.addColorStop(0.55, hexToRgba(theme.accent, 0.1));
			halo.addColorStop(1, hexToRgba(theme.accent, 0));
			ctx.fillStyle = halo;
			ctx.beginPath();
			ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
			ctx.fill();

			// Sphere drop shadow + ocean fill
			ctx.save();
			ctx.shadowColor = isDark() ? 'rgba(0,0,0,0.55)' : 'rgba(15,23,42,0.22)';
			ctx.shadowBlur = 28;
			ctx.shadowOffsetY = 8;
			ctx.beginPath();
			path(sphere);
			ctx.fillStyle = theme.ocean2;
			ctx.fill();
			ctx.restore();

			var grad = ctx.createRadialGradient(cx - radius * 0.36, cy - radius * 0.42, radius * 0.08, cx, cy, radius * 1.05);
			grad.addColorStop(0, theme.ocean1);
			grad.addColorStop(0.62, theme.ocean2);
			grad.addColorStop(1, isDark() ? '#050b15' : '#7fa9dd');
			ctx.beginPath();
			path(sphere);
			ctx.fillStyle = grad;
			ctx.fill();

			// Graticule
			ctx.beginPath();
			path(graticule);
			ctx.strokeStyle = theme.graticule;
			ctx.lineWidth = 0.65;
			ctx.stroke();

			// Land
			ctx.beginPath();
			path(landFeature);
			ctx.fillStyle = theme.land;
			ctx.fill();
			ctx.strokeStyle = theme.landStroke;
			ctx.lineWidth = 0.55;
			ctx.lineJoin = 'round';
			ctx.stroke();

			// Country borders
			ctx.beginPath();
			path(borders);
			ctx.strokeStyle = theme.borderLine;
			ctx.lineWidth = 0.45;
			ctx.stroke();

			// Rim
			ctx.beginPath();
			path(sphere);
			ctx.strokeStyle = theme.rim;
			ctx.lineWidth = 1.1;
			ctx.stroke();
		}

		function drawMarker(it) {
			ctx.save();
			ctx.globalAlpha = it.alpha;
			var isHover = !!(hover && hover.id === it.id);
			var focused = it.kind === 'region' && markerState.focusKey === it.m.key;
			var accent = theme.accent;

			if (it.kind === 'cluster') {
				if (it.isCurrent || isHover) {
					ctx.beginPath();
					ctx.arc(it.x, it.y, it.r + 5, 0, Math.PI * 2);
					ctx.strokeStyle = hexToRgba(it.isCurrent ? theme.ok : accent, isHover ? 0.75 : 0.55);
					ctx.lineWidth = 2;
					ctx.stroke();
				}
				var cg = ctx.createRadialGradient(it.x - it.r * 0.3, it.y - it.r * 0.35, it.r * 0.1, it.x, it.y, it.r);
				cg.addColorStop(0, theme.accent);
				cg.addColorStop(1, theme.accent2);
				ctx.beginPath();
				ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2);
				ctx.fillStyle = cg;
				ctx.fill();
				ctx.strokeStyle = theme.markerRing;
				ctx.lineWidth = 2;
				ctx.stroke();
				ctx.fillStyle = '#ffffff';
				ctx.font = '700 11px ' + theme.font;
				ctx.textAlign = 'center';
				ctx.textBaseline = 'middle';
				ctx.fillText(String(it.regions), it.x, it.y + 0.5);
				ctx.restore();
				return;
			}

			var color = healthColor(it.m.health);
			if (it.isCurrent || focused || isHover) {
				ctx.beginPath();
				ctx.arc(it.x, it.y, it.r + (isHover ? 5.5 : 4), 0, Math.PI * 2);
				ctx.fillStyle = hexToRgba(it.isCurrent && !isHover ? theme.ok : accent, isHover ? 0.2 : 0.14);
				ctx.fill();
				ctx.strokeStyle = hexToRgba(it.isCurrent && !isHover ? theme.ok : accent, isHover ? 0.95 : 0.68);
				ctx.lineWidth = isHover ? 1.8 : 1.4;
				ctx.stroke();
			}
			ctx.beginPath();
			ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2);
			ctx.fillStyle = color;
			ctx.fill();
			ctx.strokeStyle = it.isCurrent ? theme.ok : theme.markerRing;
			ctx.lineWidth = it.isCurrent ? 2.4 : 1.5;
			ctx.stroke();
			if (it.isCurrent) {
				ctx.beginPath();
				ctx.arc(it.x, it.y, Math.max(1.8, it.r * 0.3), 0, Math.PI * 2);
				ctx.fillStyle = theme.markerRing;
				ctx.fill();
			}
			ctx.restore();
		}

		/* Rotating radar sweep painted inside the sphere while the card is
		   running a group-wide latency test. */
		function drawScan(now) {
			if (!fx.scanning || reduced) return;
			var cx = W / 2, cy = H / 2, radius = baseScale * zoom;
			var ang = ((now % 2300) / 2300) * Math.PI * 2 - Math.PI / 2;
			ctx.save();
			ctx.beginPath();
			ctx.arc(cx, cy, radius, 0, Math.PI * 2);
			ctx.clip();
			// Soft trailing wedge: overlapping spokes fade out behind the beam.
			var spokes = 16;
			ctx.lineCap = 'butt';
			for (var i = spokes - 1; i >= 0; i--) {
				var a = ang - i * 0.042;
				var k = 1 - i / spokes;
				ctx.beginPath();
				ctx.moveTo(cx, cy);
				ctx.lineTo(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
				ctx.strokeStyle = hexToRgba(theme.accent, 0.048 * k * k);
				ctx.lineWidth = Math.max(2, radius * 0.055);
				ctx.stroke();
			}
			ctx.beginPath();
			ctx.moveTo(cx, cy);
			ctx.lineTo(cx + Math.cos(ang) * radius, cy + Math.sin(ang) * radius);
			ctx.strokeStyle = hexToRgba(theme.accent, 0.62);
			ctx.lineWidth = 1.5;
			ctx.stroke();
			ctx.restore();
		}

		/* Staggered ripples on every marker while the sweep runs. */
		function drawScanRipple(it, now) {
			if (!fx.scanning || reduced) return;
			var ph = (now / 1250 + it.x * 0.011 + it.y * 0.009) % 1;
			var rad = it.r + 2 + ph * 13;
			ctx.save();
			ctx.globalAlpha = it.alpha;
			ctx.beginPath();
			ctx.arc(it.x, it.y, rad, 0, Math.PI * 2);
			ctx.strokeStyle = hexToRgba(theme.accent, (1 - ph) * 0.55);
			ctx.lineWidth = 1.4;
			ctx.stroke();
			ctx.restore();
		}

		/* Expanding ping rings on the region that hosts the node under test. */
		function drawPing(it, now) {
			if (!fx.testKey || reduced) return;
			var has = (it.m && it.m.key === fx.testKey) || (it.keys && it.keys.indexOf(fx.testKey) >= 0);
			if (!has) return;
			ctx.save();
			ctx.globalAlpha = it.alpha;
			for (var k = 0; k < 2; k++) {
				var p = ((now % 1500) / 1500 + k * 0.5) % 1;
				ctx.beginPath();
				ctx.arc(it.x, it.y, it.r + 3 + p * 21, 0, Math.PI * 2);
				ctx.strokeStyle = hexToRgba(theme.accent, (1 - p) * 0.72);
				ctx.lineWidth = 2;
				ctx.stroke();
			}
			ctx.restore();
		}

		/* One-shot green/red ring after a single-node probe returns. */
		function drawFlash(now) {
			if (!fx.flash || reduced) return;
			var p = (now - fx.flash.t0) / 820;
			if (p < 0) p = 0;
			if (p >= 1) { fx.flash = null; return; }
			var col = fx.flash.ok ? theme.ok : theme.bad;
			for (var i = 0; i < hits.length; i++) {
				var h = hits[i];
				var has = (h.m && h.m.key === fx.flash.key) || (h.keys && h.keys.indexOf(fx.flash.key) >= 0);
				if (!has) continue;
				ctx.save();
				ctx.beginPath();
				ctx.arc(h.x, h.y, h.r + 4 + p * 20, 0, Math.PI * 2);
				ctx.strokeStyle = hexToRgba(col, (1 - p) * 0.85);
				ctx.lineWidth = 2.4;
				ctx.stroke();
				ctx.beginPath();
				ctx.arc(h.x, h.y, h.r + 2, 0, Math.PI * 2);
				ctx.fillStyle = hexToRgba(col, (1 - p) * 0.22);
				ctx.fill();
				ctx.restore();
			}
		}

		function drawPill(x, y, text) {
			ctx.save();
			ctx.font = '700 10px ' + theme.font;
			var tw = ctx.measureText(text).width;
			var w = tw + 16, h = 17;
			var px = clamp(x, 4, Math.max(4, W - w - 4));
			var py = y - h / 2;
			var r = h / 2;
			ctx.beginPath();
			ctx.moveTo(px + r, py);
			ctx.lineTo(px + w - r, py);
			ctx.arc(px + w - r, py + r, r, -Math.PI / 2, Math.PI / 2);
			ctx.lineTo(px + r, py + h);
			ctx.arc(px + r, py + r, r, Math.PI / 2, Math.PI * 1.5);
			ctx.closePath();
			ctx.fillStyle = theme.ok;
			ctx.fill();
			ctx.strokeStyle = theme.markerRing;
			ctx.lineWidth = 1.2;
			ctx.stroke();
			ctx.fillStyle = theme.okInk;
			ctx.textBaseline = 'middle';
			ctx.textAlign = 'center';
			ctx.fillText(text, px + w / 2, py + r + 0.5);
			ctx.restore();
		}

		function drawLabel(it) {
			if (!it) return;
			if (it.kind === 'cluster') {
				if (hover && hover.id === it.id) {
					var text = it.regions + ' ' + opts.t('regionsUnit');
					labelAt(it.x, it.y + it.r + 13, text, true, true);
					return;
				}
				if (it.isCurrent) drawPill(it.x, it.y + it.r + 15, opts.t('connected'));
				return;
			}
			var isFocus = markerState.focusKey === it.m.key;
			if (!(hover && hover.id === it.id) && !isFocus && !it.isCurrent && zoom < 2.35) return;
			var name = it.m.name;
			var right = it.x + it.r + 6;
			ctx.save();
			ctx.font = '600 11px ' + theme.font;
			var w = ctx.measureText(name).width;
			ctx.restore();
			if (right + w > W - 6) right = it.x - it.r - 6 - w;
			var lx = releaseX(right, w);
			if (it.isCurrent) {
				/* Two-line tag for the live exit: name above, green "已连接" pill below. */
				labelAt(lx, it.y - 6, name, true, false);
				drawPill(lx, it.y + 9, opts.t('connected'));
				return;
			}
			labelAt(lx, it.y + 0.5, name, !!(hover && hover.id === it.id), false);
		}

		function releaseX(x, w) { return clamp(x, 4, Math.max(4, W - w - 4)); }

		function labelAt(x, y, text, highlight, centered) {
			ctx.save();
			ctx.font = '600 11px ' + theme.font;
			ctx.textBaseline = 'middle';
			ctx.textAlign = centered ? 'center' : 'left';
			ctx.lineJoin = 'round';
			ctx.lineWidth = 3.2;
			ctx.strokeStyle = theme.labelHalo;
			ctx.strokeText(text, x, y);
			ctx.fillStyle = highlight ? theme.accent : theme.text;
			ctx.fillText(text, x, y);
			ctx.restore();
		}

		function render() {
			if (!W || !H) return;
			frameNow = performance.now();
			applyProjection();
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			ctx.clearRect(0, 0, W, H);

			drawStars();
			var radius = baseScale * zoom;
			drawGlobeSurface(radius);
			drawScan(frameNow);

			var items = buildItems().sort(function (a, b) {
				return (a.alpha - b.alpha) || ((a.count || 0) - (b.count || 0));
			});
			hits = [];
			var pulseItem = null;

			// Draw markers, collect hit areas
			items.forEach(function (it) {
				drawMarker(it);
				drawScanRipple(it, frameNow);
				drawPing(it, frameNow);
				hits.push(it);
				if (it.isCurrent && !pulseItem) pulseItem = it;
			});

			// Labels after markers so they stay readable
			items.forEach(drawLabel);
			drawFlash(frameNow);

			if (typeof opts.onFrame === 'function') opts.onFrame();

			// Current-exit pulse
			if (pulseItem && markerState.currentKey) {
				pulse.hidden = false;
				pulse.style.left = pulseItem.x.toFixed(1) + 'px';
				pulse.style.top = pulseItem.y.toFixed(1) + 'px';
			} else {
				pulse.hidden = true;
			}

			if (hover && !hitById(hover.id)) {
				hover = null;
				hideTooltip();
				canvas.classList.remove('oce-pointer');
			}
		}

		function hitById(id) {
			for (var i = 0; i < hits.length; i++) if (hits[i].id === id) return hits[i];
			return null;
		}

		function hitAt(x, y) {
			var best = null, bestScore = Infinity;
			for (var i = 0; i < hits.length; i++) {
				var h = hits[i];
				var d = Math.hypot(x - h.x, y - h.y);
				var reach = h.r + 7;
				if (d > reach) continue;
				var score = d / Math.max(1, h.r);
				if (score < bestScore) { bestScore = score; best = h; }
			}
			return best;
		}

		function showTooltip(hit) {
			if (!hit) { hideTooltip(); return; }
			var t = opts.t;
			if (hit.kind === 'cluster') {
				var names = hit.members.slice().sort(function (a, b) { return (b.count || 0) - (a.count || 0); }).map(function (m) { return m.name; });
				var shown = names.slice(0, 3).join(' · ');
				if (names.length > 3) shown += ' +' + (names.length - 3);
				tipTitle.textContent = shown;
				var meta = hit.regions + ' ' + t('regionsUnit') + ' · ' + hit.count + ' ' + t('nodesUnit');
				if (hit.best != null) meta += ' · ' + t('best') + ' ' + hit.best + ' ms';
				if (hit.isCurrent) meta += ' · ' + t('connected');
				tipMeta.textContent = meta;
				tipHint.textContent = t('clusterHint');
			} else {
				tipTitle.textContent = hit.m.name;
				var line = hit.count + ' ' + t('nodesUnit');
				if (hit.m.best != null) line += ' · ' + t('best') + ' ' + hit.m.best + ' ms';
				if (hit.isCurrent) line += ' · ' + t('connected');
				tipMeta.textContent = line;
				tipHint.textContent = t('clickRegion');
			}
			tooltip.hidden = false;
			var tw = tooltip.offsetWidth || 170;
			var th = tooltip.offsetHeight || 54;
			var left = hit.x + 14;
			var top = hit.y - th - 12;
			if (left + tw > W - 8) left = hit.x - tw - 14;
			if (top < 8) top = hit.y + 16;
			left = clamp(left, 8, Math.max(8, W - tw - 8));
			top = clamp(top, 8, Math.max(8, H - th - 8));
			tooltip.style.left = left.toFixed(1) + 'px';
			tooltip.style.top = top.toFixed(1) + 'px';
		}

		function hideTooltip() {
			tooltip.hidden = true;
		}

		function pauseAuto(ms) {
			autoPauseUntil = Math.max(autoPauseUntil, performance.now() + (ms || 6000));
		}

		function setHover(hit) {
			var hid = hit ? hit.id : null;
			var had = hover ? hover.id : null;
			if (had === hid) return;
			hover = hit || null;
			canvas.classList.toggle('oce-pointer', !!hit);
			if (hit) showTooltip(hit); else hideTooltip();
			render();
			if (!hover && autoRotate && !reduced) {
				lastFrame = 0;
				schedule();
			}
		}

		function updateHoverFromEvent(e) {
			var rect = canvas.getBoundingClientRect();
			var x = e.clientX - rect.left;
			var y = e.clientY - rect.top;
			if (x < 0 || y < 0 || x > rect.width || y > rect.height) { setHover(null); return; }
			setHover(hitAt(x, y));
		}

		/* ---------- Interaction ---------- */

		function setZoom(z) {
			var nz = clamp(z, MIN_ZOOM, MAX_ZOOM);
			if (Math.abs(nz - zoom) < 0.0005) return;
			zoom = nz;
		}

		function flyTo(lat, lon, targetZoom, duration) {
			lat = clamp(lat, -82, 82);
			pauseAuto(6500);
			var fromLon = center.lon;
			var delta = ((lon - fromLon + 540) % 360) - 180;
			fly = {
				t0: performance.now(),
				dur: reduced ? 1 : (duration || 700),
				fromLon: fromLon, fromLat: center.lat, fromZoom: zoom,
				toLon: fromLon + delta, toLat: lat,
				toZoom: clamp(typeof targetZoom === 'number' ? targetZoom : zoom, MIN_ZOOM, MAX_ZOOM)
			};
			inertia.x = 0; inertia.y = 0;
			hideTooltip();
			hover = null;
			canvas.classList.remove('oce-pointer');
			if (active) schedule();
		}

		function tick(now) {
			rafId = 0;
			if (!active) { lastFrame = 0; return; }
			if (!lastFrame) lastFrame = now;
			var dt = clamp(now - lastFrame, 0, 60);
			lastFrame = now;
			var keep = false;

			if (fly) {
				var p = clamp((now - fly.t0) / fly.dur, 0, 1);
				var e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
				center.lon = normLon(fly.fromLon + (fly.toLon - fly.fromLon) * e);
				center.lat = fly.fromLat + (fly.toLat - fly.fromLat) * e;
				zoom = fly.fromZoom + (fly.toZoom - fly.fromZoom) * e;
				if (p >= 1) { fly = null; }
				render();
				keep = true;
			} else if (!drag && !pinch) {
				if (Math.abs(inertia.x) > 0.004 || Math.abs(inertia.y) > 0.004) {
					var k = 0.26 / zoom;
					center.lon = normLon(center.lon - inertia.x * dt * k);
					center.lat = clamp(center.lat + inertia.y * dt * k, -82, 82);
					var decay = Math.pow(0.94, dt / 16.67);
					inertia.x *= decay; inertia.y *= decay;
					if (Math.abs(inertia.x) <= 0.004) inertia.x = 0;
					if (Math.abs(inertia.y) <= 0.004) inertia.y = 0;
					render();
					keep = true;
				} else if (autoRotate && !reduced) {
					if (!hover && now >= autoPauseUntil) {
						// Gentle drift (about 70 seconds per 90 degrees); pauses while
						// hovering or shortly after any drag / zoom / focus action.
						center.lon = normLon(center.lon + 0.0011 * dt);
						render();
						keep = true;
					} else if (!hover && !autoTimer) {
						autoTimer = window.setTimeout(function () {
							autoTimer = 0;
							lastFrame = 0;
							schedule();
						}, Math.max(60, Math.min(60000, autoPauseUntil - now)));
					}
				}
			}
			if (!reduced && active && (fx.scanning || fx.testKey || fx.flash)) {
				render();
				keep = true;
			}
			if (keep) schedule();
			else lastFrame = 0;
		}

		function schedule() {
			if (rafId || !active) return;
			rafId = window.requestAnimationFrame(tick);
		}

		function pointerCount() {
			var n = 0;
			for (var k in pointers) if (Object.prototype.hasOwnProperty.call(pointers, k)) n++;
			return n;
		}

		function twoPointDistance() {
			var pts = [];
			for (var k in pointers) if (Object.prototype.hasOwnProperty.call(pointers, k)) pts.push(pointers[k]);
			if (pts.length < 2) return 0;
			return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
		}

		function onPointerDown(e) {
			if (e.pointerType === 'mouse' && e.button !== 0) return;
			pauseAuto(6000);
			try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
			pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
			fly = null;
			inertia.x = 0; inertia.y = 0;
			hideTooltip();
			hover = null;
			canvas.classList.remove('oce-pointer');
			if (pointerCount() === 1) {
				drag = {
					id: e.pointerId, startX: e.clientX, startY: e.clientY,
					lastX: e.clientX, lastY: e.clientY, lastT: performance.now(),
					moved: false, isTouch: e.pointerType !== 'mouse'
				};
				pinch = null;
			} else if (pointerCount() >= 2) {
				drag = null;
				canvas.classList.remove('oce-grabbing');
				pinch = { dist: twoPointDistance(), zoom: zoom };
			}
			render();
		}

		function onPointerMove(e) {
			if (Object.prototype.hasOwnProperty.call(pointers, e.pointerId)) {
				pointers[e.pointerId].x = e.clientX;
				pointers[e.pointerId].y = e.clientY;
			}
			if (pinch && pointerCount() >= 2) {
				var nd = twoPointDistance();
				if (pinch.dist > 0 && nd > 0) {
					setZoom(pinch.zoom * nd / pinch.dist);
					render();
				}
				return;
			}
			if (drag && drag.id === e.pointerId) {
				var dx = e.clientX - drag.lastX;
				var dy = e.clientY - drag.lastY;
				if (!drag.moved && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 4) {
					drag.moved = true;
					canvas.classList.add('oce-grabbing');
				}
				if (drag.moved) {
					var now = performance.now();
					var dt = Math.max(8, now - drag.lastT);
					center.lon = normLon(center.lon - dx * 0.26 / zoom);
					center.lat = clamp(center.lat + dy * 0.26 / zoom, -82, 82);
					inertia.x = dx / dt;
					inertia.y = dy / dt;
					render();
				}
				drag.lastX = e.clientX;
				drag.lastY = e.clientY;
				drag.lastT = performance.now();
				return;
			}
			if (e.pointerType === 'mouse') updateHoverFromEvent(e);
		}

		function onPointerUp(e) {
			var had = Object.prototype.hasOwnProperty.call(pointers, e.pointerId);
			delete pointers[e.pointerId];
			try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}

			if (pinch) {
				if (pointerCount() < 2) pinch = null;
				if (pointerCount() === 0) drag = null;
				render();
				return;
			}
			if (drag && drag.id === e.pointerId) {
				var d = drag;
				drag = null;
				canvas.classList.remove('oce-grabbing');
				var now = performance.now();
				if (!d.moved) {
					if (e.type === 'pointerup' && had) {
						var rect = canvas.getBoundingClientRect();
						var hit = hitAt(e.clientX - rect.left, e.clientY - rect.top);
						if (hit) {
							if (hit.kind === 'cluster') {
								var c = hit.center || { lon: center.lon, lat: center.lat };
								flyTo(c.lat, c.lon, Math.max(2.1, Math.min(2.5, zoom * 1.8)), 650);
								schedule();
							} else if (hit.kind === 'region' && typeof opts.onRegionClick === 'function') {
								opts.onRegionClick(hit.m.key);
								schedule();
							}
						}
					}
				} else {
					if (now - d.lastT > 140) { inertia.x = 0; inertia.y = 0; }
					schedule();
				}
			}
		}

		function onWheel(e) {
			e.preventDefault();
			pauseAuto(5000);
			var dy = e.deltaY * (e.deltaMode === 1 ? 16 : (e.deltaMode === 2 ? 400 : 1));
			fly = null;
			inertia.x = 0; inertia.y = 0;
			setZoom(zoom * Math.exp(-dy * 0.0015));
			render();
			if (autoRotate && !reduced) schedule();
		}

		function onPointerLeave() {
			if (!drag && !pinch) setHover(null);
		}

		function onContextLost(e) { e.preventDefault(); }

		canvas.addEventListener('pointerdown', onPointerDown);
		canvas.addEventListener('pointermove', onPointerMove);
		canvas.addEventListener('pointerup', onPointerUp);
		canvas.addEventListener('pointercancel', onPointerUp);
		canvas.addEventListener('pointerleave', onPointerLeave);
		canvas.addEventListener('wheel', onWheel, { passive: false });
		canvas.addEventListener('contextmenu', onContextLost);

		var ro = null;
		if (window.ResizeObserver) {
			ro = new ResizeObserver(function () { resize(); });
			ro.observe(wrap);
		}
		window.addEventListener('resize', resize);

		readTheme();
		resize();

		/* ---------- Public API ---------- */

		return {
			setRegions: function (list, state) {
				markers = Array.isArray(list) ? list : [];
				markerState = state || { currentKey: null, focusKey: null };
				fx.scanning = !!markerState.scanning;
				fx.testKey = markerState.testKey || null;
				if (hover && !hitById(hover.id)) { hover = null; hideTooltip(); canvas.classList.remove('oce-pointer'); }
				if (active && (fx.scanning || fx.testKey)) { lastFrame = 0; schedule(); }
				render();
			},
			/* Screen position (CSS px) of a region marker in the current
			   projection, or null when it sits on the far side. Used to anchor
			   the click popover to the globe instead of a fixed corner. */
			point: function (key) {
				if (!key) return null;
				for (var i = 0; i < markers.length; i++) {
					var m = markers[i];
					if (m.key !== key || m.lat == null || m.lon == null) continue;
					if (geoDist(m) > Math.PI / 2 - 0.04) return null;
					var pt = projection([m.lon, m.lat]);
					if (!pt || !isFinite(pt[0]) || !isFinite(pt[1])) return null;
					return { x: pt[0], y: pt[1] };
				}
				return null;
			},
			flash: function (key, ok) {
				if (!key) return;
				fx.flash = { key: key, ok: ok !== false, t0: performance.now() };
				if (active && !reduced) { lastFrame = 0; schedule(); }
				render();
			},
			setAutoRotate: function (v) {
				autoRotate = !!v && !reduced;
				if (autoTimer) { window.clearTimeout(autoTimer); autoTimer = 0; }
				if (active && autoRotate) { lastFrame = 0; schedule(); }
			},
			setActive: function (v) {
				var nv = !!v;
				if (nv === active) {
					if (nv) schedule();
					return;
				}
				active = nv;
				if (!active) {
					if (rafId) window.cancelAnimationFrame(rafId);
					if (autoTimer) { window.clearTimeout(autoTimer); autoTimer = 0; }
					rafId = 0;
					lastFrame = 0;
					hideTooltip();
					hover = null;
					canvas.classList.remove('oce-pointer', 'oce-grabbing');
				} else {
					resize();
					render();
					schedule();
				}
			},
			resize: function () { resize(); },
			refreshTheme: function () { readTheme(); render(); },
			zoomBy: function (factor) {
				fly = null;
				inertia.x = 0; inertia.y = 0;
				pauseAuto(5000);
				setZoom(zoom * factor);
				render();
				if (autoRotate && !reduced) { lastFrame = 0; schedule(); }
			},
			resetView: function () {
				flyTo(HOME.lat, HOME.lon, HOME.zoom, 650);
				schedule();
			},
			focus: function (lat, lon, targetZoom) {
				if (lat == null || lon == null) return;
				flyTo(lat, lon, typeof targetZoom === 'number' ? targetZoom : zoom, 700);
				schedule();
			},
			getZoom: function () { return zoom; },
			getCenter: function () { return { lon: center.lon, lat: center.lat }; },
			destroy: function () {
				active = false;
				if (rafId) window.cancelAnimationFrame(rafId);
				if (autoTimer) { window.clearTimeout(autoTimer); autoTimer = 0; }
				if (ro) ro.disconnect();
				window.removeEventListener('resize', resize);
				if (tooltip.parentNode) tooltip.parentNode.removeChild(tooltip);
				if (pulse.parentNode) pulse.parentNode.removeChild(pulse);
			}
		};
	}

	window.OCE_Globe = { create: create };
})();
