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
		function parallelLine(lat) {
			var cs = [];
			for (var lon = -180; lon <= 180; lon += 3) cs.push([lon, lat]);
			return { type: 'LineString', coordinates: cs };
		}
		var equatorLine = parallelLine(0);
		var tropicLines = [parallelLine(23.436), parallelLine(-23.436)];
		var ORIGIN = { lon: 113.6, lat: 31.6, label: '', ip: '', isp: '', place: '', real: false };
		/* Approximate major internet hub coordinates for subtle land texture. */
		var CITY_LIGHTS = [
			[116.4,39.9],[121.5,31.2],[113.3,23.1],[114.1,22.3],[104.1,30.6],[106.5,29.6],[120.2,30.3],[118.8,32.1],[114.0,30.6],[113.6,34.7],[108.9,34.3],[117.2,39.1],[112.9,28.2],[121.5,25.0],[120.3,22.6],
			[139.7,35.7],[135.5,34.7],[139.6,35.4],[141.3,43.1],[136.9,35.2],[127.0,37.6],[129.1,35.1],[103.85,1.29],[100.5,13.75],[106.7,10.8],[105.85,21.0],[101.7,3.15],[106.8,-6.2],[107.6,-6.9],[120.98,14.6],[96.1,16.8],
			[77.2,28.6],[72.9,19.1],[77.6,13.0],[80.3,13.1],[88.4,22.6],[55.3,25.2],[51.4,35.7],[32.5,31.2],[34.8,32.1],[29.0,41.0],[37.6,55.7],[30.3,60.0],[13.4,52.5],[8.7,50.1],[9.2,45.5],[2.35,48.85],[2.2,41.4],
			[-3.7,40.4],[-0.1,51.5],[-2.2,53.5],[4.9,52.4],[4.3,50.8],[-6.3,53.3],[10.0,53.6],[12.5,41.9],[11.6,48.1],[16.4,48.2],[14.4,50.1],[19.0,47.5],[21.0,52.2],[24.9,59.3],[18.1,59.3],[12.6,55.7],[10.75,59.9],[24.9,60.2],[28.9,41.0],
			[35.2,31.8],[44.4,33.3],[46.7,24.7],[55.3,25.3],[28.0,-26.1],[18.4,-33.9],
			[-74.0,40.7],[-77.0,38.9],[-71.06,42.36],[-79.4,43.65],[-87.6,41.9],[-96.8,32.8],[-95.4,29.8],[-118.24,34.05],[-122.4,37.8],[-122.2,37.3],[-122.3,47.6],[-112.1,33.4],[-80.2,25.8],[-99.1,19.4],
			[-46.6,-23.5],[-43.2,-22.9],[-58.4,-34.6],[-70.6,-33.4],[-77.0,-12.0],[151.2,-33.9],[145.0,-37.8],[153.0,-27.5],[174.8,-36.8]
		];
		var projection = d3.geoOrthographic().clipAngle(90).precision(0.5);
		var path = d3.geoPath(projection, ctx);
		var baseSprite = { key: '', canvas: null, size: 0, half: 0 };
		var mapSprite = { key: '', canvas: null };
		var haloSprite = { key: '', canvas: null, size: 0, half: 0 };
		var rimSprite = { key: '', canvas: null, size: 0, half: 0 };
		var starsSprite = { key: '', canvas: null };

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
		var spinVel = 0;
		var SPIN_CRUISE = 0.0014;
		var fly = null;
		var inertia = { x: 0, y: 0 };
		var lastTouchAt = 0;
		var lastPenAt = 0;
		var penDownId = null;
		var ignoredPointers = {};
		var drag = null;
		var pointers = {};
		var pinch = null;
		var stars = [];

		/* Live effects driven by the card: a soft automatic latency sweep over
		   all markers, a ping on the single node being probed, a short result
		   flash when a probe finishes, and an arrival ring set when the exit
		   changes. All are skipped for reduced motion. */
		var SCAN_PERIOD = 4200;
		var SCAN_HIT = 1250;
		var SCAN_FADE = 720;
		var fx = {
			scanning: false, testKey: null, flash: null,
			scanPhase: '', scanPct: null, scanMode: '',
			scanT0: 0, scanStopAt: 0, scanMix: 0, scanLastT: 0,
			arrive: null, pillAt: 0
		};
		var scanOff = null, scanOffCtx = null;
		var frameNow = 0;
		var frameBreath = 0.5;
		var lastAmbientDraw = 0;
		var arcCache = { key: '', pts: null };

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
				scanTeal: dark ? '#2dd4bf' : '#0d9488',
				scanViolet: dark ? '#8b8cff' : '#6d5ce7',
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

		function hexToRgb(color) {
			var c = String(color || '').trim();
			var m = c.match(/^#([0-9a-f]{3})$/i);
			if (m) {
				return {
					r: parseInt(m[1].charAt(0) + m[1].charAt(0), 16),
					g: parseInt(m[1].charAt(1) + m[1].charAt(1), 16),
					b: parseInt(m[1].charAt(2) + m[1].charAt(2), 16)
				};
			}
			m = c.match(/^#([0-9a-f]{6})$/i);
			if (m) {
				return {
					r: parseInt(m[1].slice(0, 2), 16),
					g: parseInt(m[1].slice(2, 4), 16),
					b: parseInt(m[1].slice(4, 6), 16)
				};
			}
			m = c.match(/^rgba?\(([^)]+)\)$/i);
			if (m) {
				var p = m[1].split(',');
				if (p.length >= 3) {
					return { r: parseFloat(p[0]) || 0, g: parseFloat(p[1]) || 0, b: parseFloat(p[2]) || 0 };
				}
			}
			return null;
		}

		function mixRgb(a, b, t) {
			t = clamp(t, 0, 1);
			return { r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t };
		}

		function rgbCss(c, alpha) {
			return 'rgba(' + Math.round(c.r) + ',' + Math.round(c.g) + ',' + Math.round(c.b) + ',' + (alpha == null ? 1 : alpha) + ')';
		}

		function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }

		function applyProjection() {
			projection.rotate([-center.lon, -center.lat, 0]);
			projection.scale(baseScale * zoom);
			projection.translate([W / 2, H / 2]);
		}

		/* Exact orthographic projection (north-up) with optional altitude factor,
		   also returning camera depth z (>0 on the visible hemisphere). */
		function projectXYZ(lon, lat, rMul) {
			var lam = (lon - center.lon) * DEG;
			var phi = lat * DEG;
			var phi0 = center.lat * DEG;
			var cl = Math.cos(lam);
			var x = Math.cos(phi) * Math.sin(lam);
			var yUp = Math.cos(phi0) * Math.sin(phi) - Math.sin(phi0) * Math.cos(phi) * cl;
			var z = Math.sin(phi0) * Math.sin(phi) + Math.cos(phi0) * Math.cos(phi) * cl;
			var R = baseScale * zoom * (rMul || 1);
			return { x: W / 2 + x * R, y: H / 2 - yUp * R, z: z };
		}

		/* Shared breathing cadence: calm 5.2s breath when idle, smoothly blending
		   into a livelier 2.5s cadence while latency tests are running. */
		function breathAt(now) {
			var idle = 0.5 + 0.5 * Math.sin(now * (Math.PI * 2 / 5200) - Math.PI / 2);
			var fast = 0.5 + 0.5 * Math.sin(now * (Math.PI * 2 / 2500) - Math.PI / 2);
			return idle + (fast - idle) * scanVis(now);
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

		/* Unified latency palette across rail text, drawer rows and globe:
		   <300ms normal, 300-600ms slow, >600ms very slow; null = no data. */
		function exitRingColor(delay) {
			if (delay == null || !isFinite(delay) || delay < 300) return theme.ok;
			if (delay <= 600) return theme.warn;
			return theme.bad;
		}

		function regionDotColor(best) {
			if (best == null || !isFinite(best)) return theme.idle;
			if (best < 300) return theme.accent;
			if (best <= 600) return theme.warn;
			return theme.bad;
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

		function arcGeoSamples(dst) {
			var key = ORIGIN.lon.toFixed(3) + ',' + ORIGIN.lat.toFixed(3) + '>' + dst.lon.toFixed(2) + ',' + dst.lat.toFixed(2);
			if (arcCache.key !== key) {
				var interp = d3.geoInterpolate([ORIGIN.lon, ORIGIN.lat], [dst.lon, dst.lat]);
				var ang = d3.geoDistance([ORIGIN.lon, ORIGIN.lat], [dst.lon, dst.lat]);
				var lift = clamp(0.11 + ang * 0.10, 0.16, 0.26);
				var pts = [];
				for (var i = 0; i <= 64; i++) {
					var t = i / 64;
					var ll = interp(t);
					pts.push({ lon: ll[0], lat: ll[1], rMul: 1 + lift * Math.sin(Math.PI * t), t: t });
				}
				arcCache = { key: key, pts: pts };
			}
			return arcCache.pts;
		}

		function sampleArcProjected(pts, u) {
			u = clamp01(u);
			var f = u * (pts.length - 1);
			var i = Math.min(pts.length - 2, Math.floor(f));
			var k = f - i;
			var a = pts[i].pr, b = pts[i + 1].pr;
			return {
				x: a.x + (b.x - a.x) * k,
				y: a.y + (b.y - a.y) * k,
				z: a.z + (b.z - a.z) * k
			};
		}

		function drawLinkArc(dst, now, breath) {
			if (!dst) return;
			var pts = arcGeoSamples(dst);
			for (var i = 0; i < pts.length; i++) {
				pts[i].pr = projectXYZ(pts[i].lon, pts[i].lat, pts[i].rMul);
			}
			// Split into runs on the visible hemisphere
			var runs = [], cur = null;
			for (i = 0; i < pts.length; i++) {
				var p = pts[i].pr;
				if (p.z > 0.012) {
					if (!cur) { cur = []; runs.push(cur); }
					cur.push(p);
				} else {
					cur = null;
				}
			}
			if (!runs.length) return;
			var first = runs[0][0], last = runs[runs.length - 1].slice(-1)[0];
			ctx.save();
			ctx.lineCap = 'round';
			ctx.lineJoin = 'round';
			var g = (Math.hypot(last.x - first.x, last.y - first.y) > 2)
				? ctx.createLinearGradient(first.x, first.y, last.x, last.y)
				: null;
			if (g) { g.addColorStop(0, theme.accent); g.addColorStop(1, exitRingColor(currentDelay)); }
			runs.forEach(function (run) {
				if (run.length < 2) return;
				ctx.beginPath();
				for (var j = 0; j < run.length; j++) {
					if (j === 0) ctx.moveTo(run[j].x, run[j].y); else ctx.lineTo(run[j].x, run[j].y);
				}
				ctx.strokeStyle = hexToRgba(theme.accent, 0.14 + 0.08 * breath);
				ctx.lineWidth = 7;
				ctx.stroke();
				ctx.strokeStyle = g || hexToRgba(theme.accent, 0.72);
				ctx.globalAlpha = 0.80 + 0.12 * breath;
				ctx.lineWidth = 1.9;
				ctx.stroke();
				ctx.globalAlpha = 1;
			});

			// Moving data packets travelling from origin to exit
			if (!reduced) {
				for (var k = 0; k < 3; k++) {
					var tp = ((now / 3800) + k / 3) % 1;
					var head = sampleArcProjected(pts, tp);
					if (head.z <= 0.015) continue;
					var tail = sampleArcProjected(pts, Math.max(0, tp - 0.09));
					if (tail.z > 0.01) {
						var tg = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
						tg.addColorStop(0, hexToRgba(theme.ok, 0));
						tg.addColorStop(1, hexToRgba(theme.ok, 0.85));
						ctx.beginPath();
						ctx.moveTo(tail.x, tail.y);
						ctx.lineTo(head.x, head.y);
						ctx.strokeStyle = tg;
						ctx.lineWidth = 2.2;
						ctx.stroke();
					}
					var hg = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, 7);
					hg.addColorStop(0, hexToRgba(theme.ok, 0.42));
					hg.addColorStop(1, hexToRgba(theme.ok, 0));
					ctx.beginPath();
					ctx.arc(head.x, head.y, 7, 0, Math.PI * 2);
					ctx.fillStyle = hg;
					ctx.fill();
					ctx.beginPath();
					ctx.arc(head.x, head.y, 1.9, 0, Math.PI * 2);
					ctx.fillStyle = '#ffffff';
					ctx.fill();
				}
			}
			ctx.restore();
		}

		var originBusy = false;
		var currentDelay = null;
		var lastWrapRingCol = '';

		function originPlacement(items) {
			var t = projectXYZ(ORIGIN.lon, ORIGIN.lat, 1);
			if (t.z <= 0.07) return null;
			var alpha = clamp01((t.z - 0.07) / 0.15);
			var nearest = null, nd = Infinity;
			for (var i = 0; i < items.length; i++) {
				var d = Math.hypot(items[i].x - t.x, items[i].y - t.y);
				if (d < nd) { nd = d; nearest = items[i]; }
			}
			if (!nearest || nd >= nearest.r + 22) {
				return { x: t.x, y: t.y, tx: t.x, ty: t.y, displaced: false, alpha: alpha };
			}
			// Origin (e.g. Guangzhou) is only a few pixels from a regional cluster
			// (Hong Kong / Macau). Move the visible beacon to a clear nearby spot with
			// a dotted leader back to the true geographic coordinate.
			var baseAng = nd > 0.8 ? Math.atan2(t.y - nearest.y, t.x - nearest.x) : -Math.PI * 0.72;
			var offsets = [0, -0.4, 0.4, -0.8, 0.8, -1.2, 1.2, Math.PI];
			var distOut = nearest.r + 24;
			var best = null, bestScore = -Infinity;
			for (var k = 0; k < offsets.length; k++) {
				var ang = baseAng + offsets[k];
				var bx = t.x + Math.cos(ang) * distOut;
				var by = t.y + Math.sin(ang) * distOut;
				if (bx < 22 || bx > W - 34 || by < 26 || by > H - 26) continue;
				var minClear = Infinity;
				for (var j = 0; j < items.length; j++) {
					var it = items[j];
					var clear = Math.hypot(it.x - bx, it.y - by) - it.r;
					if (clear < minClear) minClear = clear;
				}
				// Prefer positions above-right/above-left of the cluster (clean label space)
				var score = minClear * 10 - Math.abs(offsets[k]) * 4 - (Math.sin(ang) > 0 ? 14 : 0);
				if (score > bestScore) { bestScore = score; best = { x: bx, y: by }; }
			}
			if (!best) return { x: t.x, y: t.y, tx: t.x, ty: t.y, displaced: false, alpha: alpha };
			return { x: best.x, y: best.y, tx: t.x, ty: t.y, displaced: true, alpha: alpha };
		}

		function drawOriginBeacon(now, breath, items) {
			var o = originPlacement(items || []);
			if (!o) return null;
			ctx.save();
			ctx.globalAlpha = o.alpha;
			if (o.displaced) {
				// True geographic position marker + dotted leader to displaced beacon
				ctx.beginPath();
				ctx.arc(o.tx, o.ty, 2.2, 0, Math.PI * 2);
				ctx.fillStyle = theme.accent;
				ctx.fill();
				ctx.strokeStyle = theme.markerRing;
				ctx.lineWidth = 1.2;
				ctx.stroke();
				ctx.beginPath();
				ctx.moveTo(o.tx, o.ty);
				ctx.lineTo(o.x, o.y);
				ctx.setLineDash([2, 2.6]);
				ctx.strokeStyle = hexToRgba(theme.accent, 0.72);
				ctx.lineWidth = 1.15;
				ctx.stroke();
				ctx.setLineDash([]);
			}
			var rr = 7 + 3.5 * breath;
			ctx.beginPath();
			ctx.arc(o.x, o.y, rr, 0, Math.PI * 2);
			ctx.strokeStyle = hexToRgba(theme.accent, 0.42 - 0.20 * breath);
			ctx.lineWidth = 1.3;
			ctx.stroke();
			ctx.beginPath();
			ctx.arc(o.x, o.y, 5.2, 0, Math.PI * 2);
			ctx.fillStyle = theme.markerRing;
			ctx.fill();
			ctx.beginPath();
			ctx.arc(o.x, o.y, 3.4, 0, Math.PI * 2);
			ctx.fillStyle = theme.accent;
			ctx.fill();

			// Immediate locating spinner while re-probing public IP
			if (originBusy) {
				ctx.beginPath();
				ctx.arc(o.x, o.y, 9.5, 0, Math.PI * 2);
				ctx.strokeStyle = hexToRgba(theme.accent, 0.22);
				ctx.lineWidth = 2;
				ctx.stroke();
				if (!reduced) {
					var a0 = (now / 260) % (Math.PI * 2);
					ctx.beginPath();
					ctx.arc(o.x, o.y, 9.5, a0, a0 + Math.PI * 1.35);
					ctx.strokeStyle = theme.accent;
					ctx.lineWidth = 2.2;
					ctx.lineCap = 'round';
					ctx.stroke();
				}
			}
			ctx.restore();
			return o;
		}

		function drawOriginLabel(o, items) {
			if (!o) return;
			var text = (ORIGIN.real && ORIGIN.label) ? ORIGIN.label : (opts.t('origin') || '');
			if (!text) return;
			// Anchor label on the outer side of the beacon away from nearest marker
			var nearest = null, nd = Infinity;
			for (var i = 0; i < items.length; i++) {
				var d = Math.hypot(items[i].x - o.x, items[i].y - o.y);
				if (d < nd) { nd = d; nearest = items[i]; }
			}
			ctx.save();
			ctx.globalAlpha = o.alpha;
			ctx.font = '600 10px ' + theme.font;
			var tx = o.x, ty = o.y - 15, align = 'center';
			if (nearest && nd < 48) {
				var ang = Math.atan2(o.y - nearest.y, o.x - nearest.x);
				// bias label upward so it never collides with the leader point below
				if (Math.sin(ang) > 0.25) ang = -Math.PI / 2 + (Math.cos(ang) >= 0 ? -0.5 : 0.5);
				var c = Math.cos(ang);
				tx = o.x + c * 16;
				ty = o.y + Math.sin(ang) * 15;
				align = c > 0.35 ? 'left' : (c < -0.35 ? 'right' : 'center');
				if (align === 'left' && tx > W - 40) { align = 'center'; tx = o.x; ty = o.y - 15; }
				if (align === 'right' && tx < 40) { align = 'center'; tx = o.x; ty = o.y - 15; }
			}
			ctx.textBaseline = 'middle';
			ctx.textAlign = align;
			ctx.lineJoin = 'round';
			ctx.lineWidth = 3.4;
			ctx.strokeStyle = theme.labelHalo;
			ctx.strokeText(text, tx, ty);
			ctx.fillStyle = theme.accent;
			ctx.fillText(text, tx, ty);
			ctx.restore();
		}

		function drawStars() {
			if (!isDark()) return;
			var key = W + 'x' + H + '|' + dpr;
			if (starsSprite.key !== key) {
				var cv = document.createElement('canvas');
				cv.width = Math.max(2, Math.round(W * dpr));
				cv.height = Math.max(2, Math.round(H * dpr));
				var sc = cv.getContext('2d');
				sc.scale(dpr, dpr);
				sc.fillStyle = '#ffffff';
				for (var i = 0; i < stars.length; i++) {
					var s = stars[i];
					sc.globalAlpha = s.a;
					sc.beginPath();
					sc.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
					sc.fill();
				}
				starsSprite.key = key;
				starsSprite.canvas = cv;
			}
			ctx.drawImage(starsSprite.canvas, 0, 0, W, H);
		}

		function drawOrbit(radius, now, breath, front) {
			if (reduced && !front) return;
			var OR = radius * 1.255;
			var FLAT = 0.40, TILT = -0.37;
			var ct = Math.cos(TILT), st = Math.sin(TILT);
			function op(theta) {
				var ex = Math.cos(theta) * OR;
				var ey = Math.sin(theta) * OR * FLAT;
				return { x: W / 2 + ex * ct - ey * st, y: H / 2 + ex * st + ey * ct };
			}
			var t0 = front ? 0 : Math.PI, t1 = front ? Math.PI : Math.PI * 2;
			var steps = 96, i, p;
			ctx.save();
			ctx.lineCap = 'round';
			// Faint continuous guide
			ctx.beginPath();
			for (i = 0; i <= steps; i++) {
				p = op(t0 + (t1 - t0) * i / steps);
				if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
			}
			var dk = isDark();
			ctx.strokeStyle = hexToRgba(theme.accent, (front ? (dk ? 0.19 : 0.32) : (dk ? 0.09 : 0.16)) + (front ? 0.08 : 0.04) * breath);
			ctx.lineWidth = dk ? 1.05 : 1.2;
			ctx.stroke();
			// Dashed tech ticks over the guide
			ctx.beginPath();
			for (i = 0; i <= steps; i++) {
				p = op(t0 + (t1 - t0) * i / steps);
				if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
			}
			ctx.setLineDash([1.6, 7.5]);
			ctx.strokeStyle = hexToRgba(theme.accent, (front ? (dk ? 0.30 : 0.46) : (dk ? 0.14 : 0.26)) + 0.08 * breath);
			ctx.lineWidth = dk ? 1.3 : 1.45;
			ctx.stroke();
			ctx.setLineDash([]);

			// Two cruising satellites with soft comet tails
			var motes = [
				{ theta: (now / 34000) * Math.PI * 2 + 0.6, dir: 1, col: theme.accent },
				{ theta: -(now / 47000) * Math.PI * 2 + 2.3, dir: -1, col: theme.accent2 }
			];
			for (var m = 0; m < motes.length; m++) {
				var mo = motes[m];
				if ((Math.sin(mo.theta) >= 0) !== front) continue;
				if (reduced) {
					p = op(mo.theta);
					ctx.beginPath();
					ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2);
					ctx.fillStyle = mo.col;
					ctx.fill();
					continue;
				}
				for (var k = 14; k >= 1; k--) {
					var frac = 1 - k / 15;
					p = op(mo.theta - mo.dir * k * 0.019);
					ctx.beginPath();
					ctx.arc(p.x, p.y, 0.7 + 1.2 * frac, 0, Math.PI * 2);
					ctx.fillStyle = hexToRgba(mo.col, (front ? 0.34 : 0.16) * frac);
					ctx.fill();
				}
				p = op(mo.theta);
				var gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 9);
				gr.addColorStop(0, hexToRgba(mo.col, front ? 0.42 : 0.22));
				gr.addColorStop(1, hexToRgba(mo.col, 0));
				ctx.beginPath();
				ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
				ctx.fillStyle = gr;
				ctx.fill();
				ctx.beginPath();
				ctx.arc(p.x, p.y, front ? 2.1 : 1.6, 0, Math.PI * 2);
				ctx.fillStyle = front ? (theme.accentInk || '#ffffff') : mo.col;
				ctx.fill();
			}
			ctx.restore();
		}

		function drawCityLights(now, breath) {
			ctx.save();
			if (isDark()) ctx.globalCompositeOperation = 'lighter';
			for (var i = 0; i < CITY_LIGHTS.length; i++) {
				var c = CITY_LIGHTS[i];
				var p = projectXYZ(c[0], c[1], 1);
				if (p.z < 0.05) continue;
				var tw = reduced ? 0.7 : (0.62 + 0.38 * Math.sin(now / 2100 + i * 1.73));
				var fade = clamp01((p.z - 0.05) / 0.22);
				var a = (isDark() ? 0.34 : 0.20) * tw * fade * (0.85 + 0.3 * breath);
				ctx.beginPath();
				ctx.arc(p.x, p.y, isDark() ? 1.05 : 0.95, 0, Math.PI * 2);
				ctx.fillStyle = isDark() ? 'rgba(255,216,150,' + a.toFixed(3) + ')' : 'rgba(72,118,182,' + a.toFixed(3) + ')';
				ctx.fill();
			}
			ctx.restore();
		}

		function path2dOf(geo, second) {
			var p2 = new Path2D();
			var shim = {
				beginPath: function () {},
				moveTo: function (x, y) { p2.moveTo(x, y); },
				lineTo: function (x, y) { p2.lineTo(x, y); },
				closePath: function () { p2.closePath(); },
				bezierCurveTo: function (a, b, c, d, e, f) { p2.bezierCurveTo(a, b, c, d, e, f); },
				quadraticCurveTo: function (a, b, c, d) { p2.quadraticCurveTo(a, b, c, d); },
				arc: function (x, y, r, s, e, ccw) { p2.arc(x, y, r, s, e, ccw); },
				rect: function (x, y, w, h) { p2.rect(x, y, w, h); }
			};
			var gp = d3.geoPath(projection, shim);
			gp(geo);
			if (second) gp(second);
			return p2;
		}

		/* Whole rotating map layer (graticule, equator/tropics, land glow/fill/relief/
		   outline, borders) baked into one offscreen canvas at a sub-pixel-quantised
		   angle (0.18 deg -> <=0.3px max error). During auto-rotate this rebuilds
		   ~7 times/s instead of 60 times/s; other frames are a single drawImage. */
		function ensureMapSprite(dark) {
			var qlon = Math.round(center.lon / 0.18) * 0.18;
			var qlat = Math.round(center.lat / 0.22) * 0.22;
			var key = qlon.toFixed(2) + '|' + qlat.toFixed(2) + '|' + zoom.toFixed(3) + '|' + W + 'x' + H + '|' + dpr +
				'|' + (dark ? 1 : 0) + '|' + theme.land + '|' + theme.landStroke + '|' + theme.accent + '|' + theme.borderLine + '|' + theme.graticule;
			if (mapSprite.key === key) return;
			var prevLon = center.lon, prevLat = center.lat;
			center.lon = qlon; center.lat = qlat;
			applyProjection();
			var pGrat = path2dOf(graticule);
			var pEq = path2dOf(equatorLine);
			var pTrop = path2dOf(tropicLines[0], tropicLines[1]);
			var pLand = path2dOf(landFeature);
			var pBord = path2dOf(borders);
			center.lon = prevLon; center.lat = prevLat;
			applyProjection();

			var cv = document.createElement('canvas');
			cv.width = Math.max(2, Math.round(W * dpr));
			cv.height = Math.max(2, Math.round(H * dpr));
			var mc = cv.getContext('2d');
			mc.scale(dpr, dpr);
			var cx = W / 2, cy = H / 2, radius = baseScale * zoom;

			mc.strokeStyle = theme.graticule;
			mc.lineWidth = 0.65;
			mc.stroke(pGrat);

			mc.strokeStyle = hexToRgba(theme.accent, 0.21);
			mc.lineWidth = 0.95;
			mc.stroke(pEq);
			mc.setLineDash([3, 4]);
			mc.strokeStyle = hexToRgba(theme.accent, 0.14);
			mc.lineWidth = 0.75;
			mc.stroke(pTrop);
			mc.setLineDash([]);

			mc.strokeStyle = hexToRgba(theme.accent, 0.13);
			mc.lineWidth = 2.6;
			mc.lineJoin = 'round';
			mc.stroke(pLand);
			mc.fillStyle = theme.land;
			mc.fill(pLand);
			mc.save();
			mc.clip(pLand);
			var relief = mc.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
			relief.addColorStop(0, 'rgba(255,255,255,' + (dark ? '0.06' : '0.35') + ')');
			relief.addColorStop(0.55, 'rgba(255,255,255,0)');
			relief.addColorStop(1, dark ? 'rgba(2,8,20,0.20)' : 'rgba(30,70,130,0.06)');
			mc.fillStyle = relief;
			mc.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
			mc.restore();
			mc.strokeStyle = theme.landStroke;
			mc.lineWidth = 0.55;
			mc.stroke(pLand);

			mc.strokeStyle = theme.borderLine;
			mc.lineWidth = 0.45;
			mc.stroke(pBord);

			mapSprite.key = key;
			mapSprite.canvas = cv;
		}

		function drawHaloSprite(cx, cy, radius, breath, svis, dark) {
			var key = radius.toFixed(2) + '|' + dpr + '|' + (dark ? 1 : 0) + '|' + theme.accent;
			if (haloSprite.key !== key) {
				var size = Math.ceil(radius * 2.48);
				var cv = document.createElement('canvas');
				cv.width = Math.max(2, Math.round(size * dpr));
				cv.height = Math.max(2, Math.round(size * dpr));
				var hc = cv.getContext('2d');
				hc.scale(dpr, dpr);
				var half = size / 2;
				var aIn = dark ? 0.31 : 0.235;
				var halo = hc.createRadialGradient(half, half, radius * 0.88, half, half, half);
				halo.addColorStop(0, hexToRgba(theme.accent, aIn));
				halo.addColorStop(0.55, hexToRgba(theme.accent, aIn * 0.32));
				halo.addColorStop(1, hexToRgba(theme.accent, 0));
				hc.fillStyle = halo;
				hc.beginPath();
				hc.arc(half, half, half, 0, Math.PI * 2);
				hc.fill();

				var ringG = hc.createRadialGradient(half, half, radius * 0.97, half, half, radius * 1.21);
				ringG.addColorStop(0, hexToRgba(theme.accent, 0));
				ringG.addColorStop(0.35, hexToRgba(theme.accent, 0.06));
				ringG.addColorStop(1, hexToRgba(theme.accent, 0));
				hc.fillStyle = ringG;
				hc.beginPath();
				hc.arc(half, half, radius * 1.21, 0, Math.PI * 2);
				hc.fill();
				haloSprite.key = key;
				haloSprite.canvas = cv;
				haloSprite.size = size;
				haloSprite.half = half;
			}
			ctx.save();
			ctx.globalAlpha = Math.min(1, 0.74 + 0.26 * breath + 0.25 * svis);
			ctx.drawImage(haloSprite.canvas, cx - haloSprite.half, cy - haloSprite.half, haloSprite.size, haloSprite.size);
			ctx.restore();
		}

		function drawRimSprite(cx, cy, radius, breath, dark) {
			var key = radius.toFixed(2) + '|' + dpr + '|' + (dark ? 1 : 0) + '|' + theme.accent;
			if (rimSprite.key !== key) {
				var size = Math.ceil(radius * 2.04);
				var cv = document.createElement('canvas');
				cv.width = Math.max(2, Math.round(size * dpr));
				cv.height = Math.max(2, Math.round(size * dpr));
				var rc = cv.getContext('2d');
				rc.scale(dpr, dpr);
				var half = size / 2;
				var inner = rc.createRadialGradient(half, half, radius * 0.68, half, half, radius);
				inner.addColorStop(0, hexToRgba(theme.accent, 0));
				inner.addColorStop(0.72, hexToRgba(theme.accent, dark ? 0.05 : 0.04));
				inner.addColorStop(1, hexToRgba(theme.accent, dark ? 0.22 : 0.16));
				rc.beginPath();
				rc.arc(half, half, radius, 0, Math.PI * 2);
				rc.fillStyle = inner;
				rc.fill();

				var limb = rc.createRadialGradient(half - radius * 0.4, half - radius * 0.44, radius * 0.55, half - radius * 0.4, half - radius * 0.44, radius * 1.42);
				limb.addColorStop(0, 'rgba(3,10,26,0)');
				limb.addColorStop(1, 'rgba(3,10,26,' + (dark ? 0.34 : 0.13) + ')');
				rc.beginPath();
				rc.arc(half, half, radius, 0, Math.PI * 2);
				rc.fillStyle = limb;
				rc.fill();
				rimSprite.key = key;
				rimSprite.canvas = cv;
				rimSprite.size = size;
				rimSprite.half = half;
			}
			ctx.save();
			ctx.globalAlpha = 0.9 + 0.1 * breath;
			ctx.drawImage(rimSprite.canvas, cx - rimSprite.half, cy - rimSprite.half, rimSprite.size, rimSprite.size);
			ctx.restore();
		}

		// Shadow + ocean base is camera-angle independent: bake once per radius/theme
		// into an offscreen sprite instead of running a 28px blur fill every frame.
		function drawSphereBase(cx, cy, radius, dark) {
			var key = radius.toFixed(2) + '|' + dpr + '|' + (dark ? 1 : 0) + '|' + theme.ocean1 + '|' + theme.ocean2;
			if (baseSprite.key !== key) {
				var size = Math.ceil((radius + 52) * 2);
				var cv = document.createElement('canvas');
				cv.width = Math.max(2, Math.round(size * dpr));
				cv.height = Math.max(2, Math.round(size * dpr));
				var sctx = cv.getContext('2d');
				sctx.scale(dpr, dpr);
				var half = size / 2;
				sctx.save();
				sctx.shadowColor = dark ? 'rgba(0,0,0,0.55)' : 'rgba(15,23,42,0.22)';
				sctx.shadowBlur = 28;
				sctx.shadowOffsetY = 8;
				sctx.beginPath();
				sctx.arc(half, half, radius, 0, Math.PI * 2);
				sctx.fillStyle = theme.ocean2;
				sctx.fill();
				sctx.restore();
				var grad = sctx.createRadialGradient(half - radius * 0.36, half - radius * 0.42, radius * 0.08, half, half, radius * 1.05);
				grad.addColorStop(0, theme.ocean1);
				grad.addColorStop(0.62, theme.ocean2);
				grad.addColorStop(1, dark ? '#050b15' : '#7fa9dd');
				sctx.beginPath();
				sctx.arc(half, half, radius, 0, Math.PI * 2);
				sctx.fillStyle = grad;
				sctx.fill();
				sctx.save();
				sctx.beginPath();
				sctx.arc(half, half, radius, 0, Math.PI * 2);
				sctx.clip();
				var glint = sctx.createRadialGradient(half - radius * 0.38, half - radius * 0.42, 0, half - radius * 0.38, half - radius * 0.42, radius * 0.85);
				glint.addColorStop(0, 'rgba(255,255,255,' + (dark ? 0.055 : 0.16) + ')');
				glint.addColorStop(1, 'rgba(255,255,255,0)');
				sctx.fillStyle = glint;
				sctx.fillRect(half - radius, half - radius, radius * 2, radius * 2);
				sctx.restore();
				baseSprite.key = key;
				baseSprite.canvas = cv;
				baseSprite.size = size;
				baseSprite.half = half;
			}
			ctx.drawImage(baseSprite.canvas, cx - baseSprite.half, cy - baseSprite.half, baseSprite.size, baseSprite.size);
		}

		function drawGlobeSurface(radius, now, breath) {
			var cx = W / 2, cy = H / 2;
			var svis = scanVis(now);
			var dark = isDark();

			// Baked breathing atmosphere halo (single drawImage)
			drawHaloSprite(cx, cy, radius, breath, svis, dark);

			// Sphere drop shadow + ocean base + sun glint (pre-baked sprite)
			drawSphereBase(cx, cy, radius, dark);

			// Rotating map layer (quantised offscreen sprite, one drawImage)
			ensureMapSprite(dark);
			ctx.drawImage(mapSprite.canvas, 0, 0, W, H);

			// City micro-lights
			drawCityLights(now, breath);

			// Inner atmosphere scattering + limb darkening (baked sprite)
			drawRimSprite(cx, cy, radius, breath, dark);

			// Rim
			ctx.beginPath();
			ctx.arc(cx, cy, radius, 0, Math.PI * 2);
			ctx.strokeStyle = theme.rim;
			ctx.lineWidth = 1.1 + 0.55 * svis;
			ctx.stroke();
		}

		function drawMarker(it, breath) {
			breath = breath == null ? 0.5 : breath;
			ctx.save();
			ctx.globalAlpha = it.alpha;
			var isHover = !!(hover && hover.id === it.id);
			var focused = it.kind === 'region' && markerState.focusKey === it.m.key;
			var accent = theme.accent;

			var ringCol = it.isCurrent ? exitRingColor(currentDelay) : theme.ok;
			if (it.kind === 'cluster') {
				if (it.isCurrent) {
					var cgr = ctx.createRadialGradient(it.x, it.y, it.r * 0.6, it.x, it.y, it.r * (2.7 + 0.5 * breath));
					cgr.addColorStop(0, hexToRgba(ringCol, 0.28 + 0.16 * breath));
					cgr.addColorStop(1, hexToRgba(ringCol, 0));
					ctx.beginPath();
					ctx.arc(it.x, it.y, it.r * (2.7 + 0.5 * breath), 0, Math.PI * 2);
					ctx.fillStyle = cgr;
					ctx.fill();
				}
				if (it.isCurrent || isHover) {
					ctx.beginPath();
					ctx.arc(it.x, it.y, it.r + 5, 0, Math.PI * 2);
					ctx.strokeStyle = hexToRgba(it.isCurrent ? ringCol : accent, isHover ? 0.85 : 0.72);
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

			var color = regionDotColor(it.m.best);
			if (it.isCurrent) {
				var aurR = it.r * (3.0 + 0.55 * breath);
				var aur = ctx.createRadialGradient(it.x, it.y, it.r * 0.7, it.x, it.y, aurR);
				aur.addColorStop(0, hexToRgba(ringCol, 0.32 + 0.18 * breath));
				aur.addColorStop(0.5, hexToRgba(ringCol, 0.12 + 0.08 * breath));
					aur.addColorStop(1, hexToRgba(ringCol, 0));
				ctx.beginPath();
				ctx.arc(it.x, it.y, aurR, 0, Math.PI * 2);
				ctx.fillStyle = aur;
				ctx.fill();
			}
			if (it.isCurrent || focused || isHover) {
				ctx.beginPath();
				ctx.arc(it.x, it.y, it.r + (isHover ? 5.5 : 4), 0, Math.PI * 2);
				ctx.fillStyle = hexToRgba(it.isCurrent && !isHover ? ringCol : accent, isHover ? 0.2 : 0.16);
				ctx.fill();
				ctx.strokeStyle = hexToRgba(it.isCurrent && !isHover ? ringCol : accent, isHover ? 0.95 : 0.72);
				ctx.lineWidth = isHover ? 1.8 : 1.4;
				ctx.stroke();
			}
			ctx.beginPath();
			ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2);
			ctx.fillStyle = color;
			ctx.fill();
			ctx.strokeStyle = it.isCurrent ? ringCol : theme.markerRing;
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

		/* ---------- Soft scan effect (auto test / group test) ---------- */

		function scanVis(now) {
			if (fx.scanning) {
				return clamp((now - fx.scanT0) / 520, 0, 1);
			}
			if (fx.scanStopAt) {
				return clamp(1 - (now - fx.scanStopAt) / SCAN_FADE, 0, 1);
			}
			return 0;
		}

		function scanConverge() {
			return (typeof fx.scanPct === 'number' && fx.scanPct >= 90) ? clamp01((fx.scanPct - 90) / 10) : 0;
		}

		function scanColor(now) {
			var target = 0;
			var pct = fx.scanPct;
			if (typeof pct === 'number') {
				if (pct >= 90) target = 2;
				else if (pct >= 78) target = 1 + (pct - 78) / 12;
				else if (pct >= 58) target = (pct - 58) / 20;
				else target = 0;
			} else if (fx.scanPhase === 'nodes') target = 1;
			else if (fx.scanPhase === 'sites') target = 1.6;
			else if (fx.scanPhase === 'switch') target = 2;
			if (!fx.scanLastT) {
				fx.scanMix = target;
			} else {
				var dt = clamp(now - fx.scanLastT, 0, 200);
				fx.scanMix += (target - fx.scanMix) * (1 - Math.exp(-dt / 420));
			}
			fx.scanLastT = now;
			var c0 = hexToRgb(theme.accent) || { r: 10, g: 132, b: 255 };
			var c1 = hexToRgb(theme.scanTeal) || { r: 45, g: 212, b: 191 };
			var c2 = hexToRgb(theme.scanViolet) || { r: 109, g: 92, b: 231 };
			var m = fx.scanMix;
			if (m <= 1) return mixRgb(c0, c1, clamp01(m));
			return mixRgb(c1, c2, clamp01(m - 1));
		}

		/* A wide, feathered aurora-like beam drawn on an offscreen layer, then
		   radially masked so it fades softly before reaching the globe rim. */
		function drawScanGlow(now) {
			if (reduced) return;
			var vis = scanVis(now);
			if (vis <= 0.002) return;
			var cx = W / 2, cy = H / 2, R = baseScale * zoom;
			if (R <= 0) return;
			if (!scanOff) {
				scanOff = document.createElement('canvas');
				scanOffCtx = scanOff.getContext('2d');
			}
			if (!scanOffCtx) return;
			if (scanOff.width !== canvas.width || scanOff.height !== canvas.height) {
				scanOff.width = canvas.width;
				scanOff.height = canvas.height;
			}
			var octx = scanOffCtx;
			var dark = isDark();
			var col = scanColor(now);
			var conv = scanConverge();
			var breath = 0.86 + 0.20 * frameBreath;
			var intensity = vis * breath * (dark ? 1.12 : 1.72) * (fx.scanMode === 'group' ? 0.88 : 1) * (1 + 0.18 * conv);
			var phase = ((((now - fx.scanT0) % SCAN_PERIOD) + SCAN_PERIOD) % SCAN_PERIOD) / SCAN_PERIOD;
			var beamAng = -Math.PI / 2 + phase * Math.PI * 2;
			var DEGR = Math.PI / 180;

			octx.setTransform(1, 0, 0, 1, 0, 0);
			octx.clearRect(0, 0, scanOff.width, scanOff.height);
			octx.setTransform(dpr, 0, 0, dpr, 0, 0);
			octx.save();
			octx.beginPath();
			octx.arc(cx, cy, R, 0, Math.PI * 2);
			octx.clip();
			octx.translate(cx, cy);
			octx.rotate(beamAng);

			if (typeof octx.createConicGradient === 'function') {
				/* Stops are degrees relative to the leading edge: a soft wide
				   tail behind it, a gentle peak and a short feather ahead. */
				var stops = [
					[-82, 0], [-58, 0.026], [-40, 0.06], [-26, 0.105], [-15, 0.16],
					[-7, 0.21], [-2, 0.255], [1.5, 0.16], [6, 0.055], [14, 0.015], [24, 0]
				];
				var grad = octx.createConicGradient(-82 * DEGR, 0, 0);
				for (var si = 0; si < stops.length; si++) {
					var tpos = clamp01((stops[si][0] + 82) / 360);
					grad.addColorStop(tpos, rgbCss(col, stops[si][1] * intensity));
				}
				octx.fillStyle = grad;
				octx.beginPath();
				octx.arc(0, 0, R * 1.02, 0, Math.PI * 2);
				octx.fill();
			} else {
				/* Fallback for browsers without conic gradients: many thin
				   spokes whose alpha follows the same soft angular profile. */
				var spokes = 96;
				octx.lineCap = 'butt';
				for (var k = 0; k < spokes; k++) {
					var aDeg = -82 + (k / spokes) * 106;
					var a = aDeg * DEGR;
					var al;
					if (aDeg <= 0) {
						al = 0.255 * Math.exp(-Math.pow(aDeg / 3.4, 2)) +
							0.135 * Math.exp(-Math.pow((aDeg + 16) / 13, 2)) +
							0.06 * Math.exp(-Math.pow((aDeg + 44) / 28, 2));
					} else {
						al = 0.22 * Math.exp(-Math.pow(aDeg / 5.5, 2));
					}
					octx.strokeStyle = rgbCss(col, al * intensity * 0.42);
					octx.lineWidth = Math.max(3, R * (106 * DEGR / spokes) * 1.6);
					octx.beginPath();
					octx.moveTo(0, 0);
					octx.lineTo(Math.cos(a) * R * 1.02, Math.sin(a) * R * 1.02);
					octx.stroke();
				}
			}

			/* Very soft leading light without a hard white line. */
			octx.save();
			octx.globalCompositeOperation = dark ? 'lighter' : 'source-over';
			var core = octx.createLinearGradient(R * 0.08, 0, R * 0.96, 0);
			core.addColorStop(0, rgbCss(col, 0));
			core.addColorStop(0.3, rgbCss(col, 0.09 * intensity));
			core.addColorStop(1, rgbCss(col, 0.2 * intensity));
			octx.strokeStyle = core;
			octx.lineWidth = 1.8;
			octx.shadowColor = rgbCss(col, 0.5 * intensity);
			octx.shadowBlur = 18;
			octx.beginPath();
			octx.moveTo(R * 0.12, 0);
			octx.lineTo(R * 0.96, 0);
			octx.stroke();
			octx.restore();
			octx.restore();

			/* Radial feather mask: keep the centre soft and fade before the rim. */
			octx.globalCompositeOperation = 'destination-in';
			var mask = octx.createRadialGradient(cx, cy, R * 0.03, cx, cy, R * 1.005);
			mask.addColorStop(0, 'rgba(0,0,0,0.62)');
			mask.addColorStop(0.38, 'rgba(0,0,0,0.96)');
			mask.addColorStop(0.52, 'rgba(0,0,0,1)');
			mask.addColorStop(0.78, 'rgba(0,0,0,0.78)');
			mask.addColorStop(0.93, 'rgba(0,0,0,0.3)');
			mask.addColorStop(1, 'rgba(0,0,0,0)');
			octx.fillStyle = mask;
			octx.fillRect(0, 0, W, H);
			octx.globalCompositeOperation = 'source-over';

			/* Composite onto the main canvas at device pixels. */
			ctx.save();
			ctx.setTransform(1, 0, 0, 1, 0, 0);
			ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over';
			ctx.drawImage(scanOff, 0, 0);
			ctx.restore();
		}

		/* Thin slow sonar rings spreading from the current exit across the globe. */
		function drawSonarRings(now, sourceItem) {
			if (reduced) return;
			var vis = scanVis(now);
			if (vis <= 0.01) return;
			var cx = W / 2, cy = H / 2, R = baseScale * zoom;
			var col = scanColor(now);
			var conv = scanConverge();
			var sx = sourceItem ? sourceItem.x : cx;
			var sy = sourceItem ? sourceItem.y : cy;
			var maxR = R * 0.97 * (1 - 0.55 * conv);
			var aK = vis * (0.85 + 0.35 * conv) * (isDark() ? 1.05 : 0.95);
			var cyc = 4000 - 800 * conv;
			ctx.save();
			ctx.beginPath();
			ctx.arc(cx, cy, R, 0, Math.PI * 2);
			ctx.clip();
			for (var k = 0; k < 3; k++) {
				var p = ((((now - fx.scanT0) / cyc) + k / 3) % 1 + 1) % 1;
				var rad = p * maxR;
				var a = (1 - p) * (1 - p) * 0.33 * aK;
				if (rad < 3 || a <= 0.0025) continue;
				ctx.beginPath();
				ctx.arc(sx, sy, rad, 0, Math.PI * 2);
				ctx.strokeStyle = rgbCss(col, a);
				ctx.lineWidth = 1.2;
				ctx.stroke();
			}
			ctx.restore();
		}

		/* Soft glow + thin ring on each marker as the sweeping beam passes it. */
		function drawScanHit(it, now) {
			if (reduced || !fx.scanning) return;
			var vis = scanVis(now);
			if (vis <= 0.01) return;
			var phase = ((((now - fx.scanT0) % SCAN_PERIOD) + SCAN_PERIOD) % SCAN_PERIOD) / SCAN_PERIOD;
			var cx = W / 2, cy = H / 2;
			var ang = Math.atan2(it.y - cy, it.x - cx);
			var cross = ((((ang + Math.PI / 2) / (Math.PI * 2)) % 1) + 1) % 1;
			var sinceFrac = ((phase - cross) % 1 + 1) % 1;
			var ms = sinceFrac * SCAN_PERIOD;
			if (ms > SCAN_HIT) return;
			var p = ms / SCAN_HIT;
			var col = scanColor(now);
			var a = (1 - p) * (1 - p) * vis * it.alpha;
			var glowR = it.r + 18 + 10 * p;
			var gr = ctx.createRadialGradient(it.x, it.y, it.r * 0.2, it.x, it.y, glowR);
			gr.addColorStop(0, rgbCss(col, 0.46 * a));
			gr.addColorStop(0.55, rgbCss(col, 0.19 * a));
			gr.addColorStop(1, rgbCss(col, 0));
			ctx.beginPath();
			ctx.arc(it.x, it.y, glowR, 0, Math.PI * 2);
			ctx.fillStyle = gr;
			ctx.fill();
			if (p < 0.68) {
				var rp = p / 0.68;
				ctx.beginPath();
				ctx.arc(it.x, it.y, it.r + 3 + rp * 13, 0, Math.PI * 2);
				ctx.strokeStyle = rgbCss(col, (1 - rp) * 0.62 * vis * it.alpha);
				ctx.lineWidth = 1.35;
				ctx.stroke();
			}
		}

		/* One-shot double ripple when the active exit just changed. */
		function drawArrive(now) {
			var ar = fx.arrive;
			if (!ar || reduced) return;
			var dur = 1250;
			var el = now - ar.t0;
			if (el > dur) { fx.arrive = null; return; }
			if (el < 0) return;
			var p = clamp(el / dur, 0, 1);
			var dark = isDark();
			var col = hexToRgb(theme.ok) || { r: 31, g: 138, b: 59 };
			var white = dark ? { r: 230, g: 255, b: 240 } : { r: 255, g: 255, b: 255 };
			for (var i = 0; i < hits.length; i++) {
				var h = hits[i];
				var has = (h.m && h.m.key === ar.key) || (h.keys && h.keys.indexOf(ar.key) >= 0);
				if (!has) continue;
				var floorR = h.r + 28 + 6 * p;
				var ga = (1 - p) * (1 - p) * 0.42;
				var gr = ctx.createRadialGradient(h.x, h.y, h.r * 0.2, h.x, h.y, floorR);
				gr.addColorStop(0, rgbCss(col, ga));
				gr.addColorStop(0.5, rgbCss(col, ga * 0.36));
				gr.addColorStop(1, rgbCss(col, 0));
				ctx.beginPath();
				ctx.arc(h.x, h.y, floorR, 0, Math.PI * 2);
				ctx.fillStyle = gr;
				ctx.fill();
				for (var k = 0; k < 2; k++) {
					var q = (el - k * 230) / 880;
					if (q < 0) continue;
					if (q > 1) q = 1;
					var rr = h.r + 4 + q * (32 + k * 8);
					var ra = Math.pow(1 - q, 1.5);
					ctx.beginPath();
					ctx.arc(h.x, h.y, rr, 0, Math.PI * 2);
					ctx.strokeStyle = rgbCss(k === 0 ? col : white, ra * (k === 0 ? 0.85 : 0.5));
					ctx.lineWidth = k === 0 ? (2.2 - 1.2 * q) : 1.2;
					ctx.stroke();
				}
				if (p < 0.45) {
					var sp = 1 - p / 0.45;
					ctx.beginPath();
					ctx.arc(h.x, h.y, h.r + 9 + (1 - sp) * 15, 0, Math.PI * 2);
					ctx.strokeStyle = rgbCss(white, sp * 0.45);
					ctx.lineWidth = 1;
					ctx.stroke();
				}
			}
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

		function pillScale(now) {
			if (reduced || !fx.pillAt) return 1;
			var p = (now - fx.pillAt) / 560;
			if (p < 0 || p >= 1) return 1;
			return 1 - 0.16 * (1 - p) + 0.2 * Math.sin(p * Math.PI) * (1 - p * 0.45);
		}

		function drawPill(x, y, text, scale) {
			ctx.save();
			ctx.font = '700 10px ' + theme.font;
			var tw = ctx.measureText(text).width;
			var w = tw + 16, h = 17;
			var px = clamp(x, 4, Math.max(4, W - w - 4));
			var py = y - h / 2;
			var r = h / 2;
			if (scale && scale !== 1) {
				ctx.translate(px + w / 2, py + r);
				ctx.scale(scale, scale);
				ctx.translate(-(px + w / 2), -(py + r));
			}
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

		function drawLabel(it, now) {
			if (!it) return;
			if (it.kind === 'cluster') {
				if (hover && hover.id === it.id) {
					var text = it.regions + ' ' + opts.t('regionsUnit');
					labelAt(it.x, it.y + it.r + 13, text, true, true);
					return;
				}
				if (it.isCurrent) drawPill(it.x, it.y + it.r + 15, opts.t('connected'), pillScale(now));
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
				drawPill(lx, it.y + 9, opts.t('connected'), pillScale(now));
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
			frameBreath = breathAt(frameNow);
			drawOrbit(radius, frameNow, frameBreath, false);
			drawGlobeSurface(radius, frameNow, frameBreath);

			var items = buildItems().sort(function (a, b) {
				return (a.alpha - b.alpha) || ((a.count || 0) - (b.count || 0));
			});
			var pulseItem = null;
			for (var pi = 0; pi < items.length; pi++) {
				if (items[pi].isCurrent) { pulseItem = items[pi]; break; }
			}

			// Great-circle link from the real local origin to the live exit
			var hasOrigin = false;
			if (pulseItem) {
				hasOrigin = true;
				var dst = (pulseItem.kind === 'cluster' && pulseItem.center)
					? pulseItem.center
					: { lon: pulseItem.m.lon, lat: pulseItem.m.lat };
				if (dst && dst.lon != null && dst.lat != null &&
					(Math.abs(dst.lon - ORIGIN.lon) > 0.8 || Math.abs(dst.lat - ORIGIN.lat) > 0.8)) {
					drawLinkArc(dst, frameNow, frameBreath);
				}
			}

			// Soft scan light sits under the markers so nodes stay crisp.
			drawScanGlow(frameNow);
			drawSonarRings(frameNow, pulseItem);
			drawOrbit(radius, frameNow, frameBreath, true);

			hits = [];
			// Draw markers, collect hit areas
			items.forEach(function (it) {
				drawMarker(it, frameBreath);
				drawScanHit(it, frameNow);
				drawPing(it, frameNow);
				hits.push(it);
			});

			// Origin beacon sits above clusters; label stays last for readability
			var originPos = hasOrigin ? drawOriginBeacon(frameNow, frameBreath, items) : null;
			if (originPos) {
				hits.push({ kind: 'origin', id: 'origin', x: originPos.x, y: originPos.y, r: 8, alpha: 1 });
			}

			// Labels after markers so they stay readable
			items.forEach(function (it) { drawLabel(it, frameNow); });
			drawOriginLabel(originPos, items);
			drawFlash(frameNow);
			drawArrive(frameNow);

			if (typeof opts.onFrame === 'function') opts.onFrame();

			// Current-exit pulse
			var curRingCss = exitRingColor(currentDelay);
			if (curRingCss !== lastWrapRingCol) {
				lastWrapRingCol = curRingCss;
				wrap.style.setProperty('--oce-cur', curRingCss);
			}
			if (pulseItem && markerState.currentKey) {
				pulse.hidden = false;
				pulse.style.left = pulseItem.x.toFixed(1) + 'px';
				pulse.style.top = pulseItem.y.toFixed(1) + 'px';
			} else {
				pulse.hidden = true;
			}

			if (hover) {
				var hh = hitById(hover.id);
				if (hh) { hover = hh; if (!tooltip.hidden) placeTooltip(hh); }
				else {
					hover = null;
					hideTooltip();
					canvas.classList.remove('oce-pointer');
				}
			}
		}

		function hitById(id) {
			for (var i = 0; i < hits.length; i++) if (hits[i].id === id) return hits[i];
			return null;
		}

	function hitAt(x, y, kind) {
		var mode = (kind === true || kind === 'touch') ? 'touch' : (kind === 'pen' ? 'pen' : 'mouse');
		var pad = mode === 'touch' ? 13 : (mode === 'pen' ? 9 : 7);
		var oh = hitById('origin');
		if (oh && Math.hypot(x - oh.x, y - oh.y) <= (mode === 'touch' ? 22 : (mode === 'pen' ? 15 : 12))) return oh;
		var best = null, bestScore = Infinity;
		for (var i = 0; i < hits.length; i++) {
			var h = hits[i];
			var d = Math.hypot(x - h.x, y - h.y);
			var reach = h.r + pad;
			if (d > reach) continue;
			var score = d / Math.max(1, h.r);
			if (score < bestScore) { bestScore = score; best = h; }
		}
		return best;
	}		function showTooltip(hit) {
			if (!hit) { hideTooltip(); return; }
			var t = opts.t;
			if (hit.kind === 'origin') {
				tipTitle.textContent = (ORIGIN.real && (ORIGIN.place || ORIGIN.label)) ? (ORIGIN.place || ORIGIN.label) : t('originTitle');
				tipMeta.textContent = ORIGIN.ip ? ('IP ' + ORIGIN.ip + (ORIGIN.isp ? ' · ' + ORIGIN.isp : '')) : t('originIpLoading');
				tipHint.textContent = t('originHint');
			} else if (hit.kind === 'cluster') {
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
			placeTooltip(hit);
		}

		function placeTooltip(hit) {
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
				spinVel = 0;
				var p = clamp((now - fly.t0) / fly.dur, 0, 1);
				var e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
				center.lon = normLon(fly.fromLon + (fly.toLon - fly.fromLon) * e);
				center.lat = fly.fromLat + (fly.toLat - fly.fromLat) * e;
				zoom = fly.fromZoom + (fly.toZoom - fly.fromZoom) * e;
				if (p >= 1) { fly = null; }
				render();
				keep = true;
		} else if (drag || pinch) {
			// Render once per animation frame while touching instead of both
			// rendering on every pointermove and running the 30fps breath loop.
			spinVel = 0;
			render();
			keep = true;
		} else {
			// inertia holds angular velocity in deg/ms (zoom-independent glide).
			if (Math.abs(inertia.x) > 0.0025 || Math.abs(inertia.y) > 0.0025) {
				spinVel = 0;
				center.lon = normLon(center.lon + inertia.x * dt);
				center.lat = clamp(center.lat + inertia.y * dt, -82, 82);
				var decay = Math.exp(-dt / 235);
				inertia.x *= decay; inertia.y *= decay;
				if (Math.abs(inertia.x) <= 0.0025) inertia.x = 0;
				if (Math.abs(inertia.y) <= 0.0025) inertia.y = 0;
					render();
					keep = true;
				} else {
					// Smoothly ramp auto-rotate speed up/down (no abrupt start or dead stop).
					var canSpin = autoRotate && !reduced && !fx.scanning &&
						!(fx.scanStopAt && now - fx.scanStopAt < SCAN_FADE) &&
						!hover && now >= autoPauseUntil;
					var targetSpin = canSpin ? SPIN_CRUISE : 0;
					if (targetSpin > 0 || spinVel > 0.00003) {
						spinVel += (targetSpin - spinVel) * (1 - Math.exp(-dt / 620));
						if (!targetSpin && spinVel < 0.00003) spinVel = 0;
						center.lon = normLon(center.lon + spinVel * dt);
						render();
						keep = true;
					} else {
						spinVel = 0;
					}
					if (!canSpin && autoRotate && !hover && now < autoPauseUntil && !autoTimer) {
						autoTimer = window.setTimeout(function () {
							autoTimer = 0;
							lastFrame = 0;
							schedule();
						}, Math.max(60, Math.min(60000, autoPauseUntil - now)));
					}
				}
			}
			if (!fx.scanning && fx.scanStopAt && now - fx.scanStopAt >= SCAN_FADE) fx.scanStopAt = 0;
			var pillBusy = fx.pillAt && (now - fx.pillAt) < 600;
			if (!reduced && active && (fx.scanning || (fx.scanStopAt && now - fx.scanStopAt < SCAN_FADE) ||
				fx.testKey || fx.flash || fx.arrive || pillBusy)) {
				render();
				lastAmbientDraw = now;
				keep = true;
			}
			// Gentle breathing never stalls when auto-rotate is off or paused
			// (30fps cap for ambient-only frames to keep CPU usage low).
			if (!keep && !reduced && active) {
				if (now - lastAmbientDraw >= 22) {
					render();
					lastAmbientDraw = now;
				}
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

	function isPenEvent(e) {
		if (e.pointerType === 'pen') return true;
		// Some WebViews report Apple Pencil as 'touch' but with tilt altitude in radians
		return e.pointerType === 'touch' && typeof e.altitudeAngle === 'number' &&
			e.altitudeAngle > 0 && e.altitudeAngle < 1.45;
	}

	function pointerKindOf(e) {
		if (isPenEvent(e)) return 'pen';
		return e.pointerType === 'mouse' ? 'mouse' : 'touch';
	}

	function degPerPxFor(inputType) {
		// 1:1 equator surface tracking is (180/pi)/R deg per px; apply a modest
		// responsiveness gain so a comfortable swipe turns a generous arc.
		var r = Math.max(40, baseScale * zoom);
		var gain = inputType === 'mouse' ? 1.45 : (inputType === 'pen' ? 1.52 : 1.58);
		return (180 / Math.PI) / r * gain;
	}

	function lonGain() {
		// Compensate parallel convergence at higher latitudes without pole whipping.
		return 1 / Math.max(0.62, Math.cos(center.lat * DEG));
	}

	function pinchCentroid() {
		var pts = [];
		for (var k in pointers) if (Object.prototype.hasOwnProperty.call(pointers, k)) pts.push(pointers[k]);
		if (pts.length < 2) return { x: 0, y: 0 };
		return { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
	}

	function beginDragForPointer(id, x, y, kind, moved) {
		var now = performance.now();
		var mode = kind === true ? 'touch' : (kind === false ? 'mouse' : (kind || 'touch'));
		drag = {
			id: id, startX: x, startY: y,
			lastX: x, lastY: y, lastT: now,
			moved: !!moved, isTouch: mode !== 'mouse', kind: mode,
			samples: [{ x: x, y: y, t: now }]
		};
	}

	function ignorePointer(id) {
		ignoredPointers[id] = true;
		delete pointers[id];
		try { canvas.releasePointerCapture(id); } catch (err) {}
	}

	function onPointerDown(e) {
		// Pen barrel button (button 2) and eraser end (button 5) never drag the globe
		if (e.button !== 0) return;
		var kind = pointerKindOf(e);
		var isPen = kind === 'pen';
		if (e.cancelable !== false) e.preventDefault();

		// Palm rejection: once a stylus is down, ignore finger/palm touches until it lifts
		if (!isPen && penDownId !== null) {
			ignorePointer(e.pointerId);
			return;
		}
		// Palm landed slightly before pen: hand control cleanly over to the pen
		if (isPen) {
			for (var pk in pointers) {
				if (Object.prototype.hasOwnProperty.call(pointers, pk) && pointers[pk].kind !== 'pen') {
					ignorePointer(pk);
				}
			}
			penDownId = e.pointerId;
			lastPenAt = performance.now();
			pinch = null;
			drag = null;
			canvas.classList.remove('oce-grabbing');
		} else if (kind === 'touch' && performance.now() - lastPenAt < 140) {
			// Brief post-lift window so a lingering palm does not hijack the globe
			ignorePointer(e.pointerId);
			return;
		}

		if (kind === 'touch') lastTouchAt = performance.now();
		pauseAuto(8000);
		try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
		pointers[e.pointerId] = { x: e.clientX, y: e.clientY, kind: kind };
		fly = null;
		spinVel = 0;
		inertia.x = 0; inertia.y = 0;
		hideTooltip();
		hover = null;
		canvas.classList.remove('oce-pointer');
		if (pointerCount() === 1) {
			beginDragForPointer(e.pointerId, e.clientX, e.clientY, kind, false);
			pinch = null;
		} else if (pointerCount() >= 2) {
			// Pen never pinch-zooms with a palm finger; two fingers do
			if (kind === 'pen' || pointers[e.pointerId].kind === 'pen') {
				pinch = null;
			} else {
				drag = null;
				canvas.classList.remove('oce-grabbing');
				var c = pinchCentroid();
				pinch = { dist: twoPointDistance(), zoom: zoom, lastCx: c.x, lastCy: c.y };
			}
		}
		schedule();
	}

	function onPointerMove(e) {
		if (ignoredPointers[e.pointerId]) return;
		var kind = pointerKindOf(e);
		if (kind === 'pen') lastPenAt = performance.now();
		if (Object.prototype.hasOwnProperty.call(pointers, e.pointerId)) {
			pointers[e.pointerId].x = e.clientX;
			pointers[e.pointerId].y = e.clientY;
		}
		if (pinch && pointerCount() >= 2) {
			var nd = twoPointDistance();
			if (pinch.dist > 0 && nd > 0) setZoom(pinch.zoom * nd / pinch.dist);
			// Two-finger pan works together with pinch zoom on tablets.
			var c = pinchCentroid();
			var cdx = c.x - pinch.lastCx, cdy = c.y - pinch.lastCy;
			if (Math.abs(cdx) + Math.abs(cdy) > 0.3) {
				var pk = degPerPxFor('touch');
				center.lon = normLon(center.lon - cdx * pk * lonGain());
				center.lat = clamp(center.lat + cdy * pk, -82, 82);
			}
			pinch.lastCx = c.x; pinch.lastCy = c.y;
			pauseAuto(8000);
			schedule();
			return;
		}
		if (drag && drag.id === e.pointerId) {
			var dx = e.clientX - drag.lastX;
			var dy = e.clientY - drag.lastY;
			// Pen tip is precise (5px), finger is forgiving (10px), mouse tight (4px)
			var slop = drag.kind === 'pen' ? 5 : (drag.kind === 'touch' ? 10 : 4);
			if (!drag.moved && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > slop) {
				drag.moved = true;
				canvas.classList.add('oce-grabbing');
			}
			if (drag.moved) {
				var now = performance.now();
				var k = degPerPxFor(drag.kind || (drag.isTouch ? 'touch' : 'mouse'));
				var lk = k * lonGain();
				center.lon = normLon(center.lon - dx * lk);
				center.lat = clamp(center.lat + dy * k, -82, 82);
				drag.samples.push({ x: e.clientX, y: e.clientY, t: now });
				while (drag.samples.length > 2 && now - drag.samples[0].t > 110) drag.samples.shift();
				var s0 = drag.samples[0];
				var span = Math.max(8, now - s0.t);
				// Velocity from the last ~110ms window survives finger-lift micro-pauses.
				inertia.x = -((e.clientX - s0.x) / span) * lk;
				inertia.y = ((e.clientY - s0.y) / span) * k;
				var sp = Math.hypot(inertia.x, inertia.y);
				if (sp > 0.85) { inertia.x *= 0.85 / sp; inertia.y *= 0.85 / sp; }
			}
			drag.lastX = e.clientX;
			drag.lastY = e.clientY;
			drag.lastT = performance.now();
			schedule();
			return;
		}
		// Hover preview: mouse and stylus hover (Apple Pencil 2 hover) both show tooltips
		if (e.pointerType === 'mouse' && performance.now() - lastTouchAt > 700 && performance.now() - lastPenAt > 400) {
			updateHoverFromEvent(e);
		} else if (isPenEvent(e) && e.buttons === 0 && penDownId === null) {
			updateHoverFromEvent(e);
		}
	}

	function onPointerUp(e) {
		if (Object.prototype.hasOwnProperty.call(ignoredPointers, e.pointerId)) {
			delete ignoredPointers[e.pointerId];
			try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
			return;
		}
		var had = Object.prototype.hasOwnProperty.call(pointers, e.pointerId);
		var upKind = had ? pointers[e.pointerId].kind : pointerKindOf(e);
		delete pointers[e.pointerId];
		try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
		if (upKind === 'touch') lastTouchAt = performance.now();
		if (upKind === 'pen') {
			lastPenAt = performance.now();
			if (penDownId === e.pointerId) penDownId = null;
			// Any finger/palm still touching after pen lifts must not take over
			if (pointerCount() > 0) {
				for (var rk in pointers) {
					if (Object.prototype.hasOwnProperty.call(pointers, rk) && pointers[rk].kind !== 'pen') ignorePointer(rk);
				}
			}
		}

		if (pinch) {
			if (pointerCount() >= 2) {
				pinch.dist = twoPointDistance();
				pinch.zoom = zoom;
				var c0 = pinchCentroid();
				pinch.lastCx = c0.x; pinch.lastCy = c0.y;
			} else if (pointerCount() === 1) {
				// Pinch -> one finger remaining: hand off straight into a drag
				// without re-pressing and without firing an accidental tap.
				pinch = null;
				for (var k in pointers) {
					if (Object.prototype.hasOwnProperty.call(pointers, k)) {
						beginDragForPointer(+k, pointers[k].x, pointers[k].y, pointers[k].kind || 'touch', true);
					}
				}
				inertia.x = 0; inertia.y = 0;
			} else {
				pinch = null;
				drag = null;
			}
			schedule();
			return;
		}
		if (drag && drag.id === e.pointerId) {
			var d = drag;
			drag = null;
			canvas.classList.remove('oce-grabbing');
			var now = performance.now();
			if (!d.moved) {
				inertia.x = 0; inertia.y = 0;
				if (e.type === 'pointerup' && had) {
					var rect = canvas.getBoundingClientRect();
					var hit = hitAt(e.clientX - rect.left, e.clientY - rect.top, d.kind || (d.isTouch ? 'touch' : 'mouse'));
					if (hit) {
						if (hit.kind === 'cluster') {
							var c = hit.center || { lon: center.lon, lat: center.lat };
							flyTo(c.lat, c.lon, Math.max(2.1, Math.min(2.5, zoom * 1.8)), 650);
							schedule();
						} else if (hit.kind === 'region' && typeof opts.onRegionClick === 'function') {
							opts.onRegionClick(hit.m.key);
							schedule();
						} else if (hit.kind === 'origin' && typeof opts.onOriginClick === 'function') {
							opts.onOriginClick();
							schedule();
						}
					}
				}
			} else {
				if (now - d.lastT > 95 || reduced || e.type !== 'pointerup') { inertia.x = 0; inertia.y = 0; }
				pauseAuto(9000);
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

	function resetPointers() {
		for (var k in pointers) {
			if (Object.prototype.hasOwnProperty.call(pointers, k)) {
				try { canvas.releasePointerCapture(k); } catch (err) {}
			}
		}
		pointers = {};
		ignoredPointers = {};
		penDownId = null;
		drag = null;
		pinch = null;
		inertia.x = 0; inertia.y = 0;
		spinVel = 0;
		canvas.classList.remove('oce-grabbing');
	}

	function onLostPointerCapture(e) {
		// Only clean up pointers that were not already handled by pointerup/cancel
		if (!Object.prototype.hasOwnProperty.call(pointers, e.pointerId) &&
			!Object.prototype.hasOwnProperty.call(ignoredPointers, e.pointerId)) return;
		delete ignoredPointers[e.pointerId];
		delete pointers[e.pointerId];
		if (penDownId === e.pointerId) penDownId = null;
		if (drag && drag.id === e.pointerId) {
			drag = null;
			inertia.x = 0; inertia.y = 0;
			canvas.classList.remove('oce-grabbing');
		}
		if (pinch) {
			pinch = null;
			drag = null;
			inertia.x = 0; inertia.y = 0;
			canvas.classList.remove('oce-grabbing');
		}
		schedule();
	}

	function onContextLost(e) { e.preventDefault(); }		canvas.addEventListener('pointerdown', onPointerDown);
		canvas.addEventListener('pointermove', onPointerMove);
		canvas.addEventListener('pointerup', onPointerUp);
		canvas.addEventListener('pointercancel', onPointerUp);
		canvas.addEventListener('pointerleave', onPointerLeave);
		canvas.addEventListener('wheel', onWheel, { passive: false });
		canvas.addEventListener('contextmenu', onContextLost);
		canvas.addEventListener('lostpointercapture', onLostPointerCapture);
		canvas.addEventListener('dragstart', function (e) { e.preventDefault(); });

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
				var prevCur = markerState.currentKey;
				markerState = state || { currentKey: null, focusKey: null };
				originBusy = !!markerState.originBusy;
				currentDelay = (typeof markerState.currentDelay === 'number' && isFinite(markerState.currentDelay)) ? markerState.currentDelay : null;
				var og = markerState.origin;
				if (og && typeof og.lon === 'number' && typeof og.lat === 'number' && isFinite(og.lon) && isFinite(og.lat)) {
					ORIGIN.lon = clamp(og.lon, -180, 180);
					ORIGIN.lat = clamp(og.lat, -85, 85);
					ORIGIN.label = typeof og.label === 'string' ? og.label.slice(0, 24) : '';
					ORIGIN.ip = typeof og.ip === 'string' ? og.ip : '';
					ORIGIN.isp = typeof og.isp === 'string' ? og.isp : '';
					ORIGIN.place = typeof og.place === 'string' ? og.place : '';
					ORIGIN.real = true;
				}
				fx.scanPhase = markerState.scanPhase || '';
				fx.scanPct = (typeof markerState.scanPct === 'number' && isFinite(markerState.scanPct)) ? markerState.scanPct : null;
				fx.scanMode = markerState.scanMode || '';
				var wasScan = fx.scanning;
				fx.scanning = !!markerState.scanning;
				var now = performance.now();
				if (fx.scanning) {
					if (!wasScan) { fx.scanT0 = now; fx.scanLastT = 0; }
					fx.scanStopAt = 0;
				} else if (wasScan) {
					fx.scanStopAt = now;
					fx.scanLastT = 0;
				}
				if (!reduced && markerState.currentKey && markerState.currentKey !== prevCur) fx.pillAt = now;
				fx.testKey = markerState.testKey || null;
				if (hover && !hitById(hover.id)) { hover = null; hideTooltip(); canvas.classList.remove('oce-pointer'); }
				if (active && (fx.scanning || wasScan !== fx.scanning || fx.testKey || fx.arrive || fx.pillAt)) {
					lastFrame = 0;
					schedule();
				}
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
			/* Double ripple + soft glow on the new exit region after a switch. */
			arrive: function (key) {
				if (!key || reduced) return;
				fx.arrive = { key: key, t0: performance.now() };
				fx.pillAt = performance.now();
				if (active) { lastFrame = 0; schedule(); }
				render();
			},
			clearArrive: function () { fx.arrive = null; },
			setAutoRotate: function (v) {
				autoRotate = !!v && !reduced;
				if (autoTimer) { window.clearTimeout(autoTimer); autoTimer = 0; }
				if (active) { lastFrame = 0; schedule(); }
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
					resetPointers();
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
