/* Carbon 10086 — OpenClash "Earth Node Picker" (OpenClash overview card).
   Loaded by themes/carbon/footer.htm only on admin/services/openclash pages.
   All data requests go to the same-origin carbon-api (Lua proxies the local
   mihomo controller; the API secret never reaches the browser). */
(function () {
	'use strict';

	if (window.__carbonOcEarth) return;
	window.__carbonOcEarth = true;

	var SCRIPT = document.currentScript;
	if (!SCRIPT) return;
	if (document.body) {
		var dp = document.body.getAttribute('data-page') || '';
		if (dp.indexOf('admin-services-openclash') !== 0) return;
		/* /ocspeed is the standalone dark speed-test app; it has no OpenClash card layout. */
		if (dp === 'admin-services-openclash-ocspeed') return;
	}

	var ROOT = SCRIPT.src.replace(/[?#].*$/, '').replace(/openclash-earth\.js$/, '');
	var VER = (SCRIPT.src.match(/[?&]v=([^&#]+)/) || [])[1] || '';
	var API_BASE = '/cgi-bin/luci/carbon-api/';
	var LS = 'carbon10086.oce.';
	var MAXK = 3.6;
	var REDUCED = false;
	try { REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}

	function storeGet(k) { try { return window.localStorage.getItem(LS + k); } catch (e) { return null; } }
	function storeSet(k, v) { try { window.localStorage.setItem(LS + k, String(v)); } catch (e) {} }
	function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
	function normLon(v) { v = ((v + 180) % 360 + 360) % 360 - 180; return v; }

	var LANG = (document.documentElement.getAttribute('lang') || 'zh').toLowerCase().indexOf('en') === 0 ? 'en' : 'zh';

	var STR = {
		zh: {
			title: '地球选节点', subtitle: 'OpenClash · 按地区选择节点', badge: '地球视图',
			current: '当前出口', auto: '自动', roNote: '自动选择组（只读）：只展示当前结果，不能手动指定节点',
			search: '搜索地区、节点或标签', sortDefault: '默认排序', sortDelay: '延迟从低到高', sortName: '按名称', sortRate: '倍率从低到高',
			test: '测试延迟', testing: '测速中…', refresh: '刷新', updated: '更新于 {t}', updatedNever: '尚未更新',
			fAll: '全部', fAlive: '只看可用', fRelay: '中转', fDirect: '直连', fMedia: '流媒体', fLow: '倍率 ≤2x',
			nodesUnit: '个节点', regionsUnit: '个地区', other: '未识别地区', otherSub: '名称里没有找到地区',
			ms: '{n} ms', untested: '未测速', timeout: '超时', down: '不可用',
			switch: '切换至此节点', switching: '切换中…', testOne: '单节点测速', testingOne: '测速中…', undo: '撤销',
			switchTo: '切换至 {name}', switched: '已切换到 {name}', undone: '已撤销切换',
			testDone: '测速完成：{n} 个节点有结果', testNodeDone: '{name}：{v}', testNodeFail: '{name}：超时或不可用',
			aliveOk: '可用', aliveNo: 'API 标记为不可用',
			noResults: '没有匹配的节点', noResultsSub: '换个关键词或筛选条件试试', noNodes: '当前组没有可显示的节点',
			offlineDown: 'OpenClash 未运行，启动后即可选择节点', offlineNoCfg: '没有找到 OpenClash 配置，请先在 OpenClash 中启动一次',
			offlineTimeout: '读取 OpenClash 状态超时，请重试', offlineUpstream: '本机 Clash API 返回异常，请检查 OpenClash 日志',
			offlineNetwork: '连接路由器接口失败，请检查网络后重试', offlineDenied: '登录已过期，请刷新页面重新登录',
			retry: '重试', loading: '正在连接 OpenClash…', globeLoading: '正在加载地球…',
			globeFallback: '地球资源加载失败，已切换为列表模式（仍可选择节点）',
			legendOk: '<150ms', legendWarn: '150–300ms', legendBad: '>300ms', legendIdle: '未测速', legendCur: '当前',
			autoRotate: '自动旋转', fullscreen: '全屏', exitFullscreen: '退出全屏', collapse: '收起', expand: '展开',
			zoomIn: '放大', zoomOut: '缩小', resetView: '重置视角', toastClose: '关闭',
			errClashDown: 'OpenClash 未运行或无法连接，请稍后重试', errTimeout: '请求超时，请重试', errRate: '测速太频繁，请 {s} 秒后再试',
			errBadNode: '该节点不在当前组中，请刷新后重试', errBadGroup: '代理组不存在，请刷新后重试', errReadonly: '该组是自动选择组，不能手动指定节点',
			errUpstream: 'Clash API 返回异常，请重试', errDenied: '登录已过期，请刷新页面重新登录', errNetwork: '网络请求失败，请重试', errUnknown: '操作失败，请重试',
			moreNodes: '+{n} 个', ariaList: '地区与节点列表'
		},
		en: {
			title: 'Earth Node Picker', subtitle: 'OpenClash · pick nodes by region', badge: 'Earth view',
			current: 'Current exit', auto: 'Auto', roNote: 'Automatic group (read-only): shows the current result, nodes cannot be picked manually',
			search: 'Search region, node or tag', sortDefault: 'Default order', sortDelay: 'Latency: low to high', sortName: 'By name', sortRate: 'Multiplier: low to high',
			test: 'Test latency', testing: 'Testing…', refresh: 'Refresh', updated: 'Updated {t}', updatedNever: 'Not updated yet',
			fAll: 'All', fAlive: 'Alive only', fRelay: 'Relay', fDirect: 'Direct', fMedia: 'Streaming', fLow: 'Rate ≤2x',
			nodesUnit: 'nodes', regionsUnit: 'regions', other: 'Unknown region', otherSub: 'No region found in the name',
			ms: '{n} ms', untested: 'Untested', timeout: 'Timeout', down: 'Unavailable',
			switch: 'Switch to this node', switching: 'Switching…', testOne: 'Test node', testingOne: 'Testing…', undo: 'Undo',
			switchTo: 'Switch to {name}', switched: 'Switched to {name}', undone: 'Switch undone',
			testDone: 'Test finished: {n} nodes responded', testNodeDone: '{name}: {v}', testNodeFail: '{name}: timeout or unavailable',
			aliveOk: 'Alive', aliveNo: 'Marked unavailable by API',
			noResults: 'No matching nodes', noResultsSub: 'Try another keyword or filter', noNodes: 'This group has no nodes to show',
			offlineDown: 'OpenClash is not running — start it to pick nodes', offlineNoCfg: 'No OpenClash configuration found. Start OpenClash once first.',
			offlineTimeout: 'Reading OpenClash state timed out, please retry', offlineUpstream: 'Local Clash API returned an error, check OpenClash logs',
			offlineNetwork: 'Cannot reach the router API, check the network and retry', offlineDenied: 'Session expired, reload the page and sign in again',
			retry: 'Retry', loading: 'Connecting to OpenClash…', globeLoading: 'Loading globe…',
			globeFallback: 'Globe assets failed to load — list mode is active and still usable',
			legendOk: '<150ms', legendWarn: '150–300ms', legendBad: '>300ms', legendIdle: 'Untested', legendCur: 'Current',
			autoRotate: 'Auto-rotate', fullscreen: 'Fullscreen', exitFullscreen: 'Exit fullscreen', collapse: 'Collapse', expand: 'Expand',
			zoomIn: 'Zoom in', zoomOut: 'Zoom out', resetView: 'Reset view', toastClose: 'Close',
			errClashDown: 'OpenClash is not running or unreachable, try again later', errTimeout: 'Request timed out, please retry', errRate: 'Testing too often, retry in {s}s',
			errBadNode: 'Node is not in the current group, refresh and retry', errBadGroup: 'Proxy group no longer exists, refresh and retry', errReadonly: 'This is an automatic group; nodes cannot be set manually',
			errUpstream: 'Clash API returned an error, please retry', errDenied: 'Session expired, reload the page and sign in again', errNetwork: 'Network request failed, please retry', errUnknown: 'Operation failed, please retry',
			moreNodes: '+{n} more', ariaList: 'Regions and nodes'
		}
	};

	function t(key, vars) {
		var s = (STR[LANG] && STR[LANG][key]) || STR.zh[key] || key;
		if (vars) {
			s = s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? String(vars[k]) : m; });
		}
		return s;
	}

	function regionName(reg, alt) {
		if (!reg) return t('other');
		if (alt) return LANG === 'en' ? reg.zh : reg.en;
		return LANG === 'en' ? reg.en : reg.zh;
	}

	function el(tag, cls, text) {
		var n = document.createElement(tag);
		if (cls) n.className = cls;
		if (text != null) n.textContent = text;
		return n;
	}

	var ICONS = {
		globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/>',
		orbit: '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>',
		maximize: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
		minimize: '<path d="M8 3v3a2 2 0 0 1-2 2H3M21 8h-3a2 2 0 0 1-2-2V3M3 16h3a2 2 0 0 1 2 2v3M16 21v-3a2 2 0 0 1 2-2h3"/>',
		chevronDown: '<path d="m6 9 6 6 6-6"/>',
		chevronUp: '<path d="m18 15-6-6-6 6"/>',
		chevronRight: '<path d="m9 18 6-6-6-6"/>',
		search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
		refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>',
		zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
		crosshair: '<circle cx="12" cy="12" r="7"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
		alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
		close: '<path d="M18 6 6 18M6 6l12 12"/>'
	};

	var SVGNS = 'http://www.w3.org/2000/svg';

	function icon(name, size) {
		var s = document.createElementNS(SVGNS, 'svg');
		var px = size || 16;
		s.setAttribute('width', px);
		s.setAttribute('height', px);
		s.setAttribute('viewBox', '0 0 24 24');
		s.setAttribute('fill', 'none');
		s.setAttribute('stroke', 'currentColor');
		s.setAttribute('stroke-width', '2');
		s.setAttribute('stroke-linecap', 'round');
		s.setAttribute('stroke-linejoin', 'round');
		s.setAttribute('aria-hidden', 'true');
		s.innerHTML = ICONS[name] || '';
		return s;
	}

	STR.zh.best = '最低';
	STR.zh.cluster = '{n} 个地区';
	STR.zh.clusterHint = '点击放大查看';
	STR.zh.nodesTotal = '{n} 个节点';
	STR.zh.latency = '延迟';
	STR.zh.clickRegion = '点击聚焦到列表';
	STR.zh.hintSwitch = '单击预览，双击或回车直接切换';
	STR.zh.currentInUse = '当前正在使用的节点';
	STR.zh.roHint = '只读组：可以测速，不能手动切换';
	STR.zh.currentGroup = '代理组';
	STR.en.best = 'Best';
	STR.en.cluster = '{n} regions';
	STR.en.clusterHint = 'Click to zoom in';
	STR.en.nodesTotal = '{n} nodes';
	STR.en.latency = 'Latency';
	STR.en.clickRegion = 'Click to focus in the list';
	STR.en.hintSwitch = 'Click to preview; double-click or Enter switches';
	STR.en.currentInUse = 'This node is currently active';
	STR.en.roHint = 'Read-only group: testing is allowed, switching is not';
	STR.en.currentGroup = 'Group';

	/* ---------- Node name parsing ---------- */

	var RE_INFO = /剩余流量|套餐到期|过期时间|到期时间|流量重置|官网|无法使用|升级客户端|请升级|Traffic|Expire|Reset|Website|客服|过期|到期/i;
	var RE_BUILTIN = /^(DIRECT|REJECT|REJECT-DROP|PASS|COMPATIBLE|GLOBAL|PASSRULE)$/i;
	var parseCache = Object.create(null);

	function parseNode(name) {
		if (Object.prototype.hasOwnProperty.call(parseCache, name)) return parseCache[name];
		var out = { raw: name, info: false, region: null, variant: '', place: '', tags: [], route: '', rate: null, tier: '' };
		var s = String(name == null ? '' : name).trim();
		if (!s || RE_INFO.test(s) || RE_BUILTIN.test(s)) {
			out.info = true;
			parseCache[name] = out;
			return out;
		}
		var parts = s.split('|').map(function (x) { return x.trim(); }).filter(function (x) { return !!x; });
		if (!parts.length) { out.info = true; parseCache[name] = out; return out; }
		var tokens = parts.slice();
		if (tokens.length > 1 && /^L\d+$/i.test(tokens[0])) out.tier = tokens.shift().toUpperCase();
		if (tokens.length > 1) {
			var m = tokens[tokens.length - 1].match(/^(\d+(?:\.\d+)?)\s*[xX]$/);
			if (m) { out.rate = parseFloat(m[1]); tokens.pop(); }
		}
		var place = tokens.shift() || '';
		out.place = place;
		tokens.forEach(function (tok) {
			if (/^(中转|直连)$/.test(tok)) out.route = tok;
			else out.tags.push(tok);
		});

		var aliases = window.OCE_ALIASES || [];
		var norm = window.OCE_REGION_NORM ? window.OCE_REGION_NORM(place) : place;
		if (!aliases.length) {
			parseCache[name] = out;
			return out;
		}
		var hit = null, hitPos = -1, hitLen = 0;
		for (var i = 0; i < aliases.length; i++) {
			var a = aliases[i], al = a.alias;
			if (al.length > norm.length) continue;
			if (a.ascii) {
				if (norm.slice(0, al.length).toLowerCase() !== al.toLowerCase()) continue;
				var next = norm.charAt(al.length);
				if (al.length < 4 && next && !/[0-9]/.test(next)) continue;
				hit = a.reg; hitPos = 0; hitLen = al.length;
				break;
			}
			if (norm.slice(0, al.length) === al) { hit = a.reg; hitPos = 0; hitLen = al.length; break; }
		}
		if (!hit && norm) {
			for (var j = 0; j < aliases.length; j++) {
				var b = aliases[j];
				if (b.ascii || b.alias.length < 2) continue;
				var idx = norm.indexOf(b.alias);
				if (idx > 0) { hit = b.reg; hitPos = idx; hitLen = b.alias.length; break; }
			}
		}
		if (hit) {
			out.region = hit;
			out.variant = norm.slice(hitPos + hitLen);
		}
		parseCache[name] = out;
		return out;
	}

	function nodeLabel(parsed) {
		if (parsed.region) {
			var base = regionName(parsed.region);
			return parsed.variant ? (base + ' ' + parsed.variant) : base;
		}
		return parsed.place || parsed.raw;
	}

	/* ---------- State ---------- */

	var S = {
		data: null, active: null, offline: null, loading: false, loaded: false,
		regions: [], nodeIndex: {}, groupInfo: null, currentRegionKey: null,
		open: {}, _openedInit: false, focusRegion: null, preview: null,
		query: '', filter: 'all', sort: 'default',
		switching: false, switchTarget: null, testing: false, testNode: null,
		lastUpdate: 0, lastAttempt: 0, toastTimer: null, undo: null,
		collapsed: storeGet('collapsed') === '1',
		autoRotate: storeGet('autorotate') !== '0' && !REDUCED,
		fullscreen: false, globeError: false, globeReady: false,
		hoverKey: null, denied: false
	};

	var R = {};

	function findGroup(name) {
		var list = visibleGroups();
		for (var i = 0; i < list.length; i++) if (list[i].name === name) return list[i];
		return null;
	}

	function asArray(v) {
		if (!v) return [];
		if (Array.isArray(v)) return v;
		if (typeof v === 'object') {
			var out = [];
			for (var k in v) if (Object.prototype.hasOwnProperty.call(v, k) && typeof v[k] === 'object') out.push(v[k]);
			return out;
		}
		return [];
	}

	function visibleGroups() {
		var list = (S.data && S.data.groups) ? asArray(S.data.groups) : [];
		return list.filter(function (g) {
			return g && typeof g.name === 'string' && (g.name !== 'GLOBAL' || (S.data && S.data.mode === 'global'));
		});
	}

	function activeGroup() { return findGroup(S.active); }

	function chooseActiveGroup() {
		var list = visibleGroups();
		if (!list.length) { S.active = null; return; }
		var saved = storeGet('group'), cand = null, i;
		if (saved) for (i = 0; i < list.length; i++) if (list[i].name === saved) { cand = list[i]; break; }
		if (!cand) for (i = 0; i < list.length; i++) if (list[i].selectable) { cand = list[i]; break; }
		if (!cand) cand = list[0];
		S.active = cand.name;
	}

	function nodeHealth(n) {
		if (n.delay == null) return 'idle';
		if (n.delay < 150) return 'ok';
		if (n.delay <= 300) return 'warn';
		return 'bad';
	}

	function regionOfName(name) {
		var p = parseNode(name);
		return p.region ? p.region.id : null;
	}

	function findRegion(key) {
		for (var i = 0; i < S.regions.length; i++) if (S.regions[i].key === key) return S.regions[i];
		return null;
	}

	function nodeMatches(n) {
		var f = S.filter;
		if (f !== 'all') {
			var p = n.parsed;
			if (f === 'alive' && !n.alive) return false;
			if (f === 'relay' && !(p.route === '中转' || String(p.variant).indexOf('中转') >= 0 || n.name.indexOf('中转') >= 0)) return false;
			if (f === 'direct' && !(p.route === '直连' || String(p.variant).indexOf('直连') >= 0 || n.name.indexOf('直连') >= 0)) return false;
			if (f === 'media' && !(p.tags.indexOf('流媒体') >= 0 || n.name.indexOf('流媒体') >= 0 || n.name.indexOf('解锁') >= 0)) return false;
			if (f === 'lowrate' && !(p.rate != null && p.rate <= 2)) return false;
		}
		if (!S.query) return true;
		var toks = S.query.toLowerCase().split(/\s+/).filter(Boolean);
		if (!toks.length) return true;
		var hay = (n.name + ' ' + nodeLabel(n.parsed) + ' ' + (n.parsed.region ? n.parsed.region.zh + ' ' + n.parsed.region.en : '') + ' ' +
			n.parsed.tags.join(' ') + ' ' + n.parsed.route + ' ' + (n.parsed.rate != null ? n.parsed.rate + 'x' : '') + ' ' + n.type + ' ' + (n.parsed.tier || '')).toLowerCase();
		for (var i = 0; i < toks.length; i++) if (hay.indexOf(toks[i]) < 0) return false;
		return true;
	}

	function nodeCompare(a, b) {
		var s = S.sort;
		if (s === 'delay') {
			if (a.delay == null && b.delay == null) return a.idx - b.idx;
			if (a.delay == null) return 1;
			if (b.delay == null) return -1;
			if (a.delay !== b.delay) return a.delay - b.delay;
			return a.idx - b.idx;
		}
		if (s === 'name') {
			var c = nodeLabel(a.parsed).localeCompare(nodeLabel(b.parsed), LANG === 'en' ? 'en' : 'zh-CN');
			return c !== 0 ? c : a.idx - b.idx;
		}
		if (s === 'rate') {
			if (a.parsed.rate == null && b.parsed.rate == null) return a.idx - b.idx;
			if (a.parsed.rate == null) return 1;
			if (b.parsed.rate == null) return -1;
			if (a.parsed.rate !== b.parsed.rate) return a.parsed.rate - b.parsed.rate;
			return a.idx - b.idx;
		}
		return a.idx - b.idx;
	}

	function rebuild() {
		S.regions = [];
		S.nodeIndex = Object.create(null);
		S.groupInfo = activeGroup();
		var g = S.groupInfo;
		S.currentRegionKey = null;
		if (!g || !S.data) return;

		var gs = Object.create(null);
		visibleGroups().forEach(function (x) { gs[x.name] = 1; });
		asArray(S.data.groups).forEach(function (x) { if (x && x.name) gs[x.name] = 1; });

		var regMap = Object.create(null);
		(g.all || []).forEach(function (name, idx) {
			if (gs[name]) return;
			if (Object.prototype.hasOwnProperty.call(S.nodeIndex, name)) return;
			var p = parseNode(name);
			if (p.info) return;
			var raw = (S.data.nodes && S.data.nodes[name]) || {};
			var node = {
				name: name, idx: idx, parsed: p, type: raw.type || '',
				alive: raw.alive !== false,
				delay: (typeof raw.delay === 'number' && raw.delay > 0) ? raw.delay : null
			};
			S.nodeIndex[name] = node;
			var key = p.region ? p.region.id : '__other';
			var bucket = regMap[key];
			if (!bucket) {
				bucket = regMap[key] = {
					key: key, region: p.region,
					name: p.region ? regionName(p.region) : t('other'),
					sub: p.region ? regionName(p.region, true) : '',
					lat: p.region ? p.region.lat : null,
					lon: p.region ? p.region.lon : null,
					nodes: []
				};
			}
			bucket.nodes.push(node);
		});

		if (typeof g.now === 'string' && g.now) {
			var cp = parseNode(g.now);
			if (cp.region) S.currentRegionKey = cp.region.id;
		}

		S.regions = Object.keys(regMap).map(function (k) {
			var r = regMap[k];
			var best = null, aliveCount = 0;
			r.nodes.forEach(function (n) {
				if (n.alive) aliveCount++;
				if (n.delay != null && (best == null || n.delay < best)) best = n.delay;
			});
			r.best = best;
			r.count = r.nodes.length;
			r.aliveCount = aliveCount;
			r.health = best == null ? 'idle' : (best < 150 ? 'ok' : (best <= 300 ? 'warn' : 'bad'));
			r.isCurrent = r.key === S.currentRegionKey;
			return r;
		});
		S.regions.sort(function (a, b) {
			if (a.key === '__other' && b.key !== '__other') return 1;
			if (b.key === '__other' && a.key !== '__other') return -1;
			if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
			if (b.count !== a.count) return b.count - a.count;
			return a.name.localeCompare(b.name, LANG === 'en' ? 'en' : 'zh-CN');
		});

		if (!S._openedInit && S.currentRegionKey && S.open[S.currentRegionKey] === undefined) {
			S.open[S.currentRegionKey] = true;
		}
		S._openedInit = true;
		if (S.preview && !S.nodeIndex[S.preview]) S.preview = null;
		if (S.focusRegion && !findRegion(S.focusRegion)) S.focusRegion = null;
	}

	function visibleRegions() {
		var out = [];
		S.regions.forEach(function (r) {
			var nodes = r.nodes.filter(nodeMatches).sort(nodeCompare);
			if (!nodes.length) return;
			out.push({ key: r.key, region: r.region, name: r.name, sub: r.sub, lat: r.lat, lon: r.lon, best: r.best, health: r.health, isCurrent: r.isCurrent, count: nodes.length, total: r.count, nodes: nodes });
		});
		return out;
	}

	function currentInfo() {
		var g = S.groupInfo;
		if (!g) return null;
		var now = typeof g.now === 'string' ? g.now : '';
		var p = now ? parseNode(now) : null;
		var node = now && S.nodeIndex[now] ? S.nodeIndex[now] : null;
		var delay = node ? node.delay : null;
		if (now && typeof delay !== 'number' && S.data && S.data.nodes && S.data.nodes[now] && typeof S.data.nodes[now].delay === 'number') delay = S.data.nodes[now].delay;
		return { group: g, raw: now, parsed: p, node: node, label: p ? (p.region ? nodeLabel(p) : now) : '—', delay: delay };
	}

	function errorText(code, extra) {
		var map = {
			clash_down: 'errClashDown', timeout: 'errTimeout', rate_limited: 'errRate', bad_node: 'errBadNode', bad_group: 'errBadGroup',
			readonly_group: 'errReadonly', upstream_error: 'errUpstream', denied: 'errDenied', network: 'errNetwork', bad_response: 'errUpstream', no_config: 'errClashDown'
		};
		if (code === 'rate_limited') return t('errRate', { s: (extra && extra.retry_after) || 3 });
		return t(map[code] || 'errUnknown');
	}

	/* ---------- DOM skeleton ---------- */

	var UI = {};
	var R = R || {};

	function fmtTime(ts) {
		if (!ts) return '';
		try {
			var d = new Date(ts * 1000);
			if (isNaN(d.getTime())) return '';
			return d.toLocaleTimeString(LANG === 'en' ? 'en-GB' : 'zh-CN', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
		} catch (e) { return ''; }
	}

	function iconButton(cls, label, iconName, size) {
		var b = el('button', cls);
		b.type = 'button';
		b.title = label;
		b.setAttribute('aria-label', label);
		b.appendChild(icon(iconName, size || 17));
		return b;
	}

	function buildCard() {
		var card = el('section', 'oc-earth');
		card.id = 'oc-earth';
		card.setAttribute('aria-label', t('title'));
		if (S.collapsed) card.classList.add('oce-collapsed');
		UI.card = card;

		/* Header */
		var head = el('div', 'oce-head');
		var titleWrap = el('div', 'oce-title');
		var logo = el('div', 'oce-logo');
		logo.appendChild(icon('globe', 21));
		var titles = el('div');
		var titleMain = el('div', 'oce-title-main');
		titleMain.appendChild(el('span', null, t('title')));
		titleMain.appendChild(el('span', 'oce-badge-oc', t('badge')));
		titles.appendChild(titleMain);
		titles.appendChild(el('div', 'oce-title-sub', t('subtitle')));
		titleWrap.appendChild(logo);
		titleWrap.appendChild(titles);

		var actions = el('div', 'oce-head-actions');
		UI.btnAuto = iconButton('oce-icon-btn', t('autoRotate'), 'orbit', 17);
		UI.btnRefresh = iconButton('oce-icon-btn', t('refresh'), 'refresh', 17);
		UI.btnFull = iconButton('oce-icon-btn', t('fullscreen'), 'maximize', 17);
		UI.btnCollapse = iconButton('oce-icon-btn', S.collapsed ? t('expand') : t('collapse'), S.collapsed ? 'chevronDown' : 'chevronUp', 17);
		UI.btnClose = iconButton('oce-icon-btn oce-close-btn', t('toastClose'), 'close', 17);
		UI.btnClose.hidden = true;
		UI.btnAuto.setAttribute('aria-pressed', S.autoRotate ? 'true' : 'false');
		if (S.autoRotate) UI.btnAuto.classList.add('oce-on');
		actions.appendChild(UI.btnAuto);
		actions.appendChild(UI.btnRefresh);
		actions.appendChild(UI.btnFull);
		actions.appendChild(UI.btnCollapse);
		actions.appendChild(UI.btnClose);
		head.appendChild(titleWrap);
		head.appendChild(actions);
		card.appendChild(head);

		/* Offline banner */
		UI.banner = el('div', 'oce-banner oce-banner-warn');
		UI.banner.hidden = true;
		UI.banner.setAttribute('role', 'status');
		UI.bannerText = el('span', null, '');
		UI.bannerRetry = el('button', 'oce-banner-retry', t('retry'));
		UI.bannerRetry.type = 'button';
		UI.banner.appendChild(icon('alert', 15));
		UI.banner.appendChild(UI.bannerText);
		UI.banner.appendChild(UI.bannerRetry);
		card.appendChild(UI.banner);

		/* Toolbar */
		var toolbar = el('div', 'oce-toolbar');
		UI.groups = el('div', 'oce-groups');
		UI.groups.setAttribute('role', 'tablist');
		UI.groups.setAttribute('aria-label', t('currentGroup'));
		var tools = el('div', 'oce-tools');
		var search = el('label', 'oce-search');
		search.appendChild(icon('search', 15));
		UI.search = el('input', 'oce-search-input');
		UI.search.type = 'search';
		UI.search.placeholder = t('search');
		UI.search.setAttribute('aria-label', t('search'));
		UI.search.autocomplete = 'off';
		UI.search.spellcheck = false;
		search.appendChild(UI.search);
		UI.sort = el('select', 'oce-select');
		UI.sort.setAttribute('aria-label', t('sortDefault'));
		[['default', t('sortDefault')], ['delay', t('sortDelay')], ['name', t('sortName')], ['rate', t('sortRate')]].forEach(function (o) {
			var opt = el('option', null, o[1]);
			opt.value = o[0];
			UI.sort.appendChild(opt);
		});
		UI.btnTest = el('button', 'oce-btn oce-btn-primary');
		UI.btnTest.type = 'button';
		UI.btnTest.appendChild(icon('zap', 14));
		UI.testLabel = el('span', null, t('test'));
		UI.btnTest.appendChild(UI.testLabel);
		tools.appendChild(search);
		tools.appendChild(UI.sort);
		tools.appendChild(UI.btnTest);
		toolbar.appendChild(UI.groups);
		toolbar.appendChild(tools);
		card.appendChild(toolbar);

		/* Filters + update info */
		var subbar = el('div', 'oce-subbar');
		UI.chips = el('div', 'oce-chips');
		UI.chipBtns = {};
		[['all', t('fAll')], ['alive', t('fAlive')], ['relay', t('fRelay')], ['direct', t('fDirect')], ['media', t('fMedia')], ['lowrate', t('fLow')]].forEach(function (f) {
			var b = el('button', 'oce-chip' + (S.filter === f[0] ? ' oce-active' : ''), f[1]);
			b.type = 'button';
			b.setAttribute('data-filter', f[0]);
			b.setAttribute('aria-pressed', S.filter === f[0] ? 'true' : 'false');
			UI.chipBtns[f[0]] = b;
			UI.chips.appendChild(b);
		});
		UI.updated = el('span', 'oce-updated', t('updatedNever'));
		subbar.appendChild(UI.chips);
		subbar.appendChild(UI.updated);
		card.appendChild(subbar);

		/* Main area */
		var main = el('div', 'oce-main');
		UI.wrap = el('div', 'oce-globe-wrap');
		UI.canvas = el('canvas', 'oce-globe');
		UI.canvas.setAttribute('role', 'img');
		UI.canvas.setAttribute('aria-label', t('title'));
		UI.wrap.appendChild(UI.canvas);
		UI.loading = el('div', 'oce-globe-loading');
		var spinner = el('div', 'oce-spinner');
		UI.loadingText = el('span', null, t('globeLoading'));
		UI.loading.appendChild(spinner);
		UI.loading.appendChild(UI.loadingText);
		UI.wrap.appendChild(UI.loading);
		UI.fallback = el('div', 'oce-globe-fallback');
		UI.fallback.hidden = true;
		UI.fallbackText = el('span', null, t('globeFallback'));
		UI.fallback.appendChild(UI.fallbackText);
		UI.wrap.appendChild(UI.fallback);

		var zoom = el('div', 'oce-zoom');
		UI.btnZoomIn = el('button', null, '+');
		UI.btnZoomIn.type = 'button';
		UI.btnZoomIn.title = t('zoomIn');
		UI.btnZoomIn.setAttribute('aria-label', t('zoomIn'));
		UI.btnZoomOut = el('button', null, '−');
		UI.btnZoomOut.type = 'button';
		UI.btnZoomOut.title = t('zoomOut');
		UI.btnZoomOut.setAttribute('aria-label', t('zoomOut'));
		UI.btnZoomReset = el('button', null);
		UI.btnZoomReset.type = 'button';
		UI.btnZoomReset.title = t('resetView');
		UI.btnZoomReset.setAttribute('aria-label', t('resetView'));
		UI.btnZoomReset.appendChild(icon('crosshair', 15));
		zoom.appendChild(UI.btnZoomIn);
		zoom.appendChild(UI.btnZoomOut);
		zoom.appendChild(UI.btnZoomReset);
		UI.wrap.appendChild(zoom);

		var legend = el('div', 'oce-legend');
		[['ok', 'legendOk'], ['warn', 'legendWarn'], ['bad', 'legendBad'], ['idle', 'legendIdle'], ['accent', 'legendCur']].forEach(function (l) {
			var sp = el('span');
			sp.appendChild(el('i', 'oce-dot oce-dot-' + l[0]));
			sp.appendChild(document.createTextNode(t(l[1])));
			legend.appendChild(sp);
		});
		UI.wrap.appendChild(legend);

		UI.panel = el('div', 'oce-panel');
		UI.current = el('div', 'oce-current');
		var curLabel = el('div', 'oce-current-label');
		curLabel.appendChild(el('span', null, t('current')));
		UI.currentGroup = el('span', 'oce-current-group', '—');
		curLabel.appendChild(UI.currentGroup);
		UI.currentName = el('div', 'oce-current-name', '—');
		UI.currentMeta = el('div', 'oce-current-meta');
		UI.currentRo = el('div', 'oce-current-ro', t('roNote'));
		UI.currentRo.hidden = true;
		UI.current.appendChild(curLabel);
		UI.current.appendChild(UI.currentName);
		UI.current.appendChild(UI.currentMeta);
		UI.current.appendChild(UI.currentRo);
		UI.list = el('div', 'oce-list');
		UI.list.setAttribute('role', 'region');
		UI.list.setAttribute('aria-label', t('ariaList'));
		UI.panel.appendChild(UI.current);
		UI.panel.appendChild(UI.list);
		main.appendChild(UI.wrap);
		main.appendChild(UI.panel);
		card.appendChild(main);

		/* Toast */
		UI.toast = el('div', 'oce-toast');
		UI.toast.setAttribute('role', 'status');
		UI.toast.setAttribute('aria-live', 'polite');
		UI.toastMsg = el('span', 'oce-toast-msg', '');
		UI.toastBtn = el('button', 'oce-toast-btn', t('undo'));
		UI.toastBtn.type = 'button';
		UI.toastBtn.hidden = true;
		UI.toast.appendChild(UI.toastMsg);
		UI.toast.appendChild(UI.toastBtn);
		card.appendChild(UI.toast);

		return card;
	}

	function offlineKey(code) {
		var map = {
			clash_down: 'offlineDown', no_config: 'offlineNoCfg', timeout: 'offlineTimeout',
			upstream_error: 'offlineUpstream', bad_response: 'offlineUpstream', network: 'offlineNetwork', denied: 'offlineDenied'
		};
		return map[code] || 'offlineUpstream';
	}

	function offlineMessage(code) {
		return t(offlineKey(code));
	}

	/* ---------- Rendering ---------- */

	function renderBanner() {
		if (!S.offline) {
			UI.banner.hidden = true;
			return;
		}
		var code = S.offline;
		var bad = code === 'clash_down' || code === 'no_config' || code === 'denied';
		UI.banner.hidden = false;
		UI.banner.className = 'oce-banner ' + (bad ? 'oce-banner-bad' : 'oce-banner-warn');
		UI.bannerText.textContent = offlineMessage(code);
		UI.bannerRetry.hidden = code === 'denied';
	}

	function renderGroups() {
		UI.groups.textContent = '';
		var list = (S.data && S.data.ok) ? visibleGroups() : [];
		if (!list.length) {
			UI.groups.hidden = true;
			return;
		}
		UI.groups.hidden = false;
		list.forEach(function (g) {
			var active = g.name === S.active;
			var pill = el('button', 'oce-group-pill' + (active ? ' oce-active' : '') + (g.selectable ? '' : ' oce-readonly'));
			pill.type = 'button';
			pill.setAttribute('role', 'tab');
			pill.setAttribute('aria-selected', active ? 'true' : 'false');
			pill.title = g.name + (g.selectable ? '' : ' · ' + t('auto'));
			pill.appendChild(el('span', 'oce-group-name', g.name));
			if (!g.selectable) pill.appendChild(el('span', 'oce-group-tag', t('auto')));
			pill.addEventListener('click', function () { onGroupClick(g.name); });
			UI.groups.appendChild(pill);
		});
	}

	function appendTags(container, parsed) {
		if (!parsed) return;
		if (parsed.tier) container.appendChild(el('span', 'oce-tag oce-tag-tier', parsed.tier));
		if (parsed.route) container.appendChild(el('span', 'oce-tag oce-tag-route', parsed.route));
		(parsed.tags || []).forEach(function (tag) {
			container.appendChild(el('span', 'oce-tag' + (tag === '流媒体' ? ' oce-tag-route' : ''), tag));
		});
		if (parsed.rate != null) container.appendChild(el('span', 'oce-tag oce-tag-rate', parsed.rate + 'x'));
	}

	function delayView(node) {
		if (!node) return { cls: 'oce-delay-idle', text: t('untested'), health: 'idle' };
		if (typeof node.delay === 'number') {
			if (node.delay < 150) return { cls: 'oce-delay-ok', text: t('ms', { n: node.delay }), health: 'ok' };
			if (node.delay <= 300) return { cls: 'oce-delay-warn', text: t('ms', { n: node.delay }), health: 'warn' };
			return { cls: 'oce-delay-bad', text: t('ms', { n: node.delay }), health: 'bad' };
		}
		if (node.alive === false) return { cls: 'oce-delay-down', text: t('down'), health: 'bad' };
		return { cls: 'oce-delay-idle', text: t('untested'), health: 'idle' };
	}

	function renderCurrent() {
		var cur = currentInfo();
		UI.currentGroup.textContent = cur ? cur.group.name : '—';
		UI.currentGroup.title = cur ? cur.group.name : '';
		UI.currentName.textContent = cur ? cur.label : '—';
		UI.currentName.title = cur && cur.raw ? cur.raw : '';
		UI.currentMeta.textContent = '';
		if (cur) {
			var builtin = !!(cur.parsed && cur.parsed.info);
			if (!builtin) {
				var rawNode = (S.data && S.data.nodes && S.data.nodes[cur.raw]) || cur.node;
				var dv = delayView(rawNode ? { delay: cur.delay, alive: rawNode.alive } : null);
				UI.currentMeta.appendChild(el('span', 'oce-node-delay ' + dv.cls, dv.text));
				appendTags(UI.currentMeta, cur.parsed);
			} else if (cur.raw) {
				UI.currentMeta.appendChild(el('span', 'oce-tag oce-tag-type', cur.raw));
			}
		}
		UI.currentRo.hidden = !cur || cur.group.selectable;
	}

	function isRegionOpen(key) {
		if (S.query || S.filter !== 'all') return true;
		return !!S.open[key];
	}

	function regionHeader(reg) {
		var btn = el('button', 'oce-region-head');
		btn.type = 'button';
		btn.setAttribute('aria-expanded', isRegionOpen(reg.key) ? 'true' : 'false');
		btn.appendChild(icon('chevronRight', 14));
		btn.firstChild.classList.add('oce-region-chevron');
		btn.appendChild(el('i', 'oce-dot oce-dot-' + reg.health));
		btn.appendChild(el('span', 'oce-region-name', reg.name));
		if (reg.sub) btn.appendChild(el('span', 'oce-region-en', reg.sub));
		btn.appendChild(el('span', 'oce-region-spacer'));
		if (reg.best != null) btn.appendChild(el('span', 'oce-region-best', t('ms', { n: reg.best })));
		var cnt = el('span', 'oce-region-count', String(reg.count));
		cnt.title = reg.count + ' ' + t('nodesUnit');
		btn.appendChild(cnt);
		btn.addEventListener('click', function () { onRegionToggle(reg.key); });
		return btn;
	}

	function nodeRow(n, g) {
		var p = n.parsed;
		var dv = delayView(n);
		var isCurrent = g && g.now === n.name;
		var nodeEl = el('div', 'oce-node' + (isCurrent ? ' oce-current-node' : '') + (S.preview === n.name ? ' oce-preview' : '') + (n.alive === false ? ' oce-down' : ''));
		nodeEl.setAttribute('data-node', n.name);
		UI.nodeEls[n.name] = nodeEl;
		var mainBtn = el('button', 'oce-node-main');
		mainBtn.type = 'button';
		mainBtn.title = n.name + (g.selectable ? '\n' + t('hintSwitch') : '\n' + t('roHint'));
		mainBtn.appendChild(el('span', 'oce-node-dot oce-dot-' + dv.health));
		var info = el('span', 'oce-node-info');
		var titleLine = el('span', 'oce-node-titleline');
		titleLine.appendChild(el('span', 'oce-node-name', nodeLabel(p)));
		if (isCurrent) titleLine.appendChild(el('span', 'oce-current-chip', t('legendCur')));
		info.appendChild(titleLine);
		var tags = el('span', 'oce-node-tags');
		appendTags(tags, p);
		if (n.type) tags.appendChild(el('span', 'oce-tag oce-tag-type', n.type));
		if (tags.childNodes.length) info.appendChild(tags);
		mainBtn.appendChild(info);
		mainBtn.appendChild(el('span', 'oce-node-delay ' + dv.cls, dv.text));
		mainBtn.addEventListener('click', function () { previewNode(n.name); });
		mainBtn.addEventListener('dblclick', function (ev) {
			ev.preventDefault();
			if (g.selectable && !isCurrent) doSwitch(n.name);
		});
		mainBtn.addEventListener('keydown', function (ev) {
			if (ev.key === 'Enter' && S.preview === n.name && g.selectable && !isCurrent) {
				ev.preventDefault();
				doSwitch(n.name);
			}
		});
		nodeEl.appendChild(mainBtn);

		if (S.preview === n.name) {
			var act = el('div', 'oce-node-actions');
			var hint = el('span', 'oce-hint', !g.selectable ? t('roHint') : (isCurrent ? t('currentInUse') : t('hintSwitch')));
			act.appendChild(hint);
			if (g.selectable && !isCurrent) {
				var switchingThis = S.switching && S.switchTarget === n.name;
				var sw = el('button', 'oce-btn oce-btn-primary oce-btn-sm' + (switchingThis ? ' oce-spinning' : ''), switchingThis ? t('switching') : t('switch'));
				sw.type = 'button';
				sw.disabled = S.switching;
				sw.addEventListener('click', function (ev) { ev.stopPropagation(); doSwitch(n.name); });
				act.appendChild(sw);
			}
			var testingThis = S.testingNode === n.name;
			var tb = el('button', 'oce-btn oce-btn-sm', testingThis ? t('testingOne') : t('testOne'));
			tb.type = 'button';
			tb.disabled = !!S.testingNode || S.switching;
			if (testingThis) tb.classList.add('oce-spinning');
			tb.addEventListener('click', function (ev) { ev.stopPropagation(); doTestNode(n.name); });
			act.appendChild(tb);
			nodeEl.appendChild(act);
		}
		return nodeEl;
	}

	function renderList() {
		var top = UI.list.scrollTop;
		UI.list.textContent = '';
		UI.regionEls = {};
		UI.nodeEls = Object.create(null);
		R.vis = [];

		if (S.offline) {
			UI.list.appendChild(el('div', 'oce-empty', offlineMessage(S.offline)));
			renderUpdated();
			return;
		}
		if (!S.loaded) {
			UI.list.appendChild(el('div', 'oce-empty', t('loading')));
			renderUpdated();
			return;
		}
		var g = S.groupInfo;
		if (!g) {
			UI.list.appendChild(el('div', 'oce-empty', t('noNodes')));
			renderUpdated();
			return;
		}
		var regions = visibleRegions();
		R.vis = regions;
		if (!regions.length) {
			var total = S.regions.reduce(function (sum, r) { return sum + r.count; }, 0);
			var emp = el('div', 'oce-empty');
			emp.appendChild(el('div', null, total ? t('noResults') : t('noNodes')));
			emp.appendChild(el('small', null, total ? t('noResultsSub') : ''));
			UI.list.appendChild(emp);
			renderUpdated();
			return;
		}
		var frag = document.createDocumentFragment();
		regions.forEach(function (reg) {
			var wrap = el('div', 'oce-region');
			wrap.setAttribute('data-region', reg.key);
			var open = isRegionOpen(reg.key);
			if (open) wrap.classList.add('oce-open');
			if (S.focusRegion === reg.key) wrap.classList.add('oce-region-focus');
			wrap.appendChild(regionHeader(reg));
			if (open) {
				var body = el('div', 'oce-region-body');
				reg.nodes.forEach(function (n) { body.appendChild(nodeRow(n, g)); });
				wrap.appendChild(body);
			}
			UI.regionEls[reg.key] = wrap;
			frag.appendChild(wrap);
		});
		UI.list.appendChild(frag);
		UI.list.scrollTop = top;
		renderUpdated();
	}

	function renderUpdated() {
		var vis = R.vis || [];
		var nodes = 0;
		vis.forEach(function (r) { nodes += r.count; });
		var parts = [];
		if (S.data && S.data.ok) {
			parts.push(vis.length + ' ' + t('regionsUnit'));
			parts.push(nodes + ' ' + t('nodesUnit'));
		}
		parts.push(S.lastUpdate ? t('updated', { t: fmtTime(S.lastUpdate) }) : t('updatedNever'));
		UI.updated.textContent = parts.join(' · ');
	}

	function renderControls() {
		var off = !S.data || !S.data.ok || !!S.offline;
		var g = S.groupInfo;
		UI.search.disabled = off;
		UI.sort.disabled = off;
		UI.btnTest.disabled = off || !g || S.testing || S.switching;
		UI.btnTest.classList.toggle('oce-spinning', !!S.testing);
		UI.testLabel.textContent = S.testing ? t('testing') : t('test');
		Object.keys(UI.chipBtns).forEach(function (k) {
			var b = UI.chipBtns[k];
			b.disabled = off;
			b.classList.toggle('oce-active', S.filter === k);
			b.setAttribute('aria-pressed', S.filter === k ? 'true' : 'false');
		});
		UI.btnRefresh.disabled = !!S.loading;
		UI.btnRefresh.classList.toggle('oce-spinning', !!S.loading);
		UI.btnAuto.classList.toggle('oce-on', !!S.autoRotate);
		UI.btnAuto.setAttribute('aria-pressed', S.autoRotate ? 'true' : 'false');
		UI.btnAuto.disabled = REDUCED;
		if (REDUCED) UI.btnAuto.title = t('autoRotate') + ' (reduced motion)';
		UI.btnFull.classList.toggle('oce-on', !!S.fullscreen);
		UI.btnFull.title = S.fullscreen ? t('exitFullscreen') : t('fullscreen');
		UI.btnFull.setAttribute('aria-label', UI.btnFull.title);
		UI.btnFull.textContent = '';
		UI.btnFull.appendChild(icon(S.fullscreen ? 'minimize' : 'maximize', 17));
		UI.btnCollapse.hidden = !!S.fullscreen;
		UI.btnCollapse.textContent = '';
		UI.btnCollapse.appendChild(icon(S.collapsed ? 'chevronDown' : 'chevronUp', 17));
		UI.btnCollapse.title = S.collapsed ? t('expand') : t('collapse');
		UI.btnCollapse.setAttribute('aria-label', UI.btnCollapse.title);
		UI.btnCollapse.setAttribute('aria-expanded', S.collapsed ? 'false' : 'true');
	}

	function renderAll() {
		renderBanner();
		renderGroups();
		renderCurrent();
		renderList();
		renderControls();
		syncGlobe();
	}

	/* ---------- Network ---------- */

	function apiRequest(method, ep, body) {
		var ctrl = null, timer = null;
		try {
			if (window.AbortController) {
				ctrl = new AbortController();
				timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 32000);
			}
		} catch (e) { ctrl = null; }
		var headers = { Accept: 'application/json' };
		var opt = { method: method, credentials: 'same-origin', cache: 'no-store', headers: headers };
		if (body != null) {
			headers['Content-Type'] = 'application/json';
			headers['X-Requested-With'] = 'XMLHttpRequest';
			opt.body = JSON.stringify(body);
		}
		if (ctrl) opt.signal = ctrl.signal;
		var url = API_BASE + ep + (method === 'GET' ? ('?_=' + Date.now()) : '');
		return fetch(url, opt).then(function (r) {
			return r.text().then(function (txt) {
				var data = null;
				try { data = JSON.parse(txt); } catch (e) {}
				if (r.status === 403) return { ok: false, error: 'denied' };
				if (!data || typeof data !== 'object') return { ok: false, error: r.status >= 500 ? 'upstream_error' : 'bad_response' };
				return data;
			});
		}).catch(function (e) {
			return { ok: false, error: (e && e.name === 'AbortError') ? 'timeout' : 'network' };
		}).then(function (res) {
			if (timer) clearTimeout(timer);
			return res;
		});
	}

	function handleSummary(json) {
		if (json && json.ok === true) {
			S.offline = null;
			S.loaded = true;
			var ts = (typeof json.ts === 'number' && json.ts > 0) ? json.ts : Math.floor(Date.now() / 1000);
			S.lastUpdate = ts;
			var sig = '';
			try { sig = JSON.stringify(json); } catch (e) {}
			if (sig !== S.sig) {
				S.data = json;
				S.sig = sig;
				if (!findGroup(S.active)) chooseActiveGroup();
				rebuild();
				renderAll();
			} else if (S.data) {
				S.data.ts = json.ts;
				S.data.mode = json.mode;
			}
			renderUpdated();
		} else {
			var code = (json && json.error) || 'upstream_error';
			S.offline = code;
			S.data = null;
			S.sig = '';
			S.preview = null;
			S.focusRegion = null;
			S.lastUpdate = 0;
			S.loaded = true;
			rebuild();
			renderAll();
		}
	}

	function fetchSummary(force) {
		if (S.loading) {
			if (force) S.refreshQueued = true;
			return;
		}
		if (S.collapsed) return;
		var epoch = S.epoch || 0;
		S.loading = true;
		renderControls();
		if (!S.loaded) renderList();
		apiRequest('GET', 'openclash').then(function (json) {
			S.loading = false;
			if (epoch === (S.epoch || 0)) handleSummary(json);
			else S.refreshQueued = true;
			renderControls();
			if (S.refreshQueued) {
				S.refreshQueued = false;
				fetchSummary(true);
			}
		});
	}

	/* ---------- Actions ---------- */

	function applyDelays(delays) {
		if (!S.data || !S.data.nodes || !delays || typeof delays !== 'object') return 0;
		var count = 0;
		Object.keys(delays).forEach(function (k) {
			var d = delays[k];
			if (typeof d === 'number' && d > 0 && S.data.nodes[k]) {
				S.data.nodes[k].delay = Math.round(d);
				S.data.nodes[k].alive = true;
				count++;
			}
		});
		if (count) {
			S.epoch = (S.epoch || 0) + 1;
			S.sig = '';
			S.lastUpdate = Math.floor(Date.now() / 1000);
			rebuild();
			renderAll();
		}
		return count;
	}

	function doSwitch(name) {
		var g = S.groupInfo;
		if (!g || S.switching) return;
		if (!g.selectable) {
			showToast(t('errReadonly'), { error: true });
			return;
		}
		if (name === g.now) return;
		var prevNow = typeof g.now === 'string' && g.now ? g.now : null;
		var target = S.nodeIndex[name] || { parsed: parseNode(name) };
		var label = target.parsed ? (target.parsed.region ? nodeLabel(target.parsed) : name) : name;
		S.switching = true;
		S.switchTarget = name;
		renderList();
		renderControls();
		apiRequest('POST', 'openclash-select', { group: g.name, name: name }).then(function (res) {
			S.switching = false;
			S.switchTarget = null;
			if (!res || res.ok !== true) {
				renderList();
				renderControls();
				showToast(errorText(res && res.error, res), { error: true });
				return;
			}
			S.epoch = (S.epoch || 0) + 1;
			S.sig = '';
			g.now = name;
			S.data.ts = Math.floor(Date.now() / 1000);
			S.lastUpdate = S.data.ts;
			S.preview = null;
			if (target.parsed && target.parsed.region) S.focusRegion = target.parsed.region.id;
			S.undo = { group: g.name, oldName: prevNow, newName: name };
			rebuild();
			renderAll();
			showToast(t('switched', { name: label }), prevNow ? { undo: doUndo, duration: 5000 } : { duration: 4000 });
			fetchSummary(true);
		});
	}

	function doUndo() {
		var u = S.undo;
		if (!u || !u.oldName || S.switching) return;
		S.switching = true;
		S.switchTarget = u.oldName;
		renderList();
		renderControls();
		apiRequest('POST', 'openclash-select', { group: u.group, name: u.oldName }).then(function (res) {
			S.switching = false;
			S.switchTarget = null;
			if (!res || res.ok !== true) {
				renderList();
				renderControls();
				showToast(errorText(res && res.error, res), { error: true });
				return;
			}
			S.epoch = (S.epoch || 0) + 1;
			S.sig = '';
			var gg = findGroup(u.group);
			if (gg) gg.now = u.oldName;
			if (S.data) S.data.ts = Math.floor(Date.now() / 1000);
			S.lastUpdate = Math.floor(Date.now() / 1000);
			S.undo = null;
			rebuild();
			renderAll();
			showToast(t('undone'));
			fetchSummary(true);
		});
	}

	function doTestGroup() {
		var g = S.groupInfo;
		if (!g || S.testing) return;
		S.testing = true;
		renderControls();
		renderList();
		apiRequest('POST', 'openclash-delay', { group: g.name }).then(function (res) {
			S.testing = false;
			renderControls();
			if (!res || res.ok !== true) {
				renderList();
				renderControls();
				showToast(errorText(res && res.error, res), { error: true });
				return;
			}
			var n = applyDelays(res.delays || {});
			if (!n) {
				renderList();
				renderControls();
			}
			showToast(t('testDone', { n: n }));
			fetchSummary(true);
		});
	}

	function doTestNode(name) {
		var g = S.groupInfo;
		if (!g || S.testingNode) return;
		S.testingNode = name;
		renderList();
		apiRequest('POST', 'openclash-delay', { group: g.name, name: name }).then(function (res) {
			S.testingNode = null;
			if (!res || res.ok !== true) {
				renderList();
				renderControls();
				showToast(errorText(res && res.error, res), { error: true });
				return;
			}
			var delays = res.delays || {};
			var d = typeof delays[name] === 'number' ? delays[name] : null;
			var applied = applyDelays(delays);
			if (!applied) {
				renderList();
				renderControls();
			}
			var node = S.nodeIndex[name];
			var label = node ? nodeLabel(node.parsed) : name;
			if (d) showToast(t('testNodeDone', { name: label, v: t('ms', { n: d }) }));
			else showToast(t('testNodeFail', { name: label }));
			fetchSummary(true);
		});
	}

	function onGroupClick(name) {
		if (S.active === name) return;
		S.active = name;
		storeSet('group', name);
		S.open = {};
		S._openedInit = false;
		S.preview = null;
		S.focusRegion = null;
		rebuild();
		renderAll();
		var cur = currentInfo();
		if (cur && cur.parsed && cur.parsed.region && R.globe) {
			var z = R.globe.getZoom ? R.globe.getZoom() : 1;
			R.globe.focus(cur.parsed.region.lat, cur.parsed.region.lon, Math.max(1.6, Math.min(z, 2.4)));
		}
	}

	function previewNode(name) {
		var n = S.nodeIndex[name];
		if (!n) return;
		S.preview = name;
		if (n.parsed.region) {
			S.focusRegion = n.parsed.region.id;
			S.open[S.focusRegion] = true;
		}
		renderList();
		syncGlobe();
		var row = UI.nodeEls && UI.nodeEls[name];
		if (row) ensureListVisible(row, true);
		if (n.parsed.region && R.globe && !S.collapsed) {
			var z = R.globe.getZoom ? R.globe.getZoom() : 1;
			R.globe.focus(n.parsed.region.lat, n.parsed.region.lon, Math.max(1.8, z));
		}
	}

	function ensureListVisible(elm, preferTop) {
		requestAnimationFrame(function () {
			var lr = UI.list.getBoundingClientRect();
			var er = elm.getBoundingClientRect();
			if (!lr.height || !er.height) return;
			if (preferTop && (er.top < lr.top || er.top > lr.bottom - 80)) {
				UI.list.scrollTop += (er.top - lr.top) - 6;
			} else if (er.bottom > lr.bottom) {
				UI.list.scrollTop += er.bottom - lr.bottom + 8;
			} else if (er.top < lr.top) {
				UI.list.scrollTop += er.top - lr.top - 8;
			}
		});
	}

	function onRegionToggle(key) {
		var currentlyOpen = isRegionOpen(key);
		S.open[key] = !currentlyOpen;
		if (!S.open[key] && S.focusRegion === key) S.focusRegion = null;
		renderList();
		syncGlobe();
	}

	function focusRegionFromGlobe(key) {
		var reg = findRegion(key);
		if (!reg || reg.key === '__other') return;
		S.focusRegion = key;
		S.open[key] = true;
		S.preview = null;
		renderList();
		syncGlobe();
		var elm = UI.regionEls && UI.regionEls[key];
		if (elm) ensureListVisible(elm, true);
	}

	/* ---------- Toast ---------- */

	function hideToast() {
		if (UI.toastTimer) {
			clearTimeout(UI.toastTimer);
			UI.toastTimer = null;
		}
		if (!UI.toast) return;
		UI.toast.classList.remove('oce-show');
		UI.toastBtn.hidden = true;
		S.toastAction = null;
	}

	function showToast(msg, opts) {
		if (!UI.toast) return;
		if (UI.toastTimer) {
			clearTimeout(UI.toastTimer);
			UI.toastTimer = null;
		}
		opts = opts || {};
		UI.toastMsg.textContent = msg;
		UI.toast.classList.toggle('oce-toast-error', !!opts.error);
		var undoFn = typeof opts.undo === 'function' ? opts.undo : null;
		S.toastAction = undoFn;
		UI.toastBtn.hidden = !undoFn;
		UI.toastBtn.disabled = false;
		UI.toast.classList.add('oce-show');
		var dur = typeof opts.duration === 'number' ? opts.duration : (undoFn ? 5000 : 4000);
		UI.toastTimer = setTimeout(hideToast, dur);
	}

	/* ---------- Globe integration ---------- */

	function syncGlobe() {
		if (!R.globe) return;
		var markers = [];
		var err = !S.data || !S.data.ok || !!S.offline;
		if (!err) {
			var list = R.vis || visibleRegions();
			list.forEach(function (r) {
				if (r.lat == null || r.lon == null || r.key === '__other') return;
				markers.push({
					key: r.key, name: r.name, sub: r.sub, lat: r.lat, lon: r.lon,
					count: r.count, health: r.health, isCurrent: !!r.isCurrent, best: r.best
				});
			});
		}
		var focusKey = null;
		if (S.preview && S.nodeIndex[S.preview] && S.nodeIndex[S.preview].parsed.region) focusKey = S.nodeIndex[S.preview].parsed.region.id;
		else if (S.focusRegion) focusKey = S.focusRegion;
		R.globe.setRegions(markers, { currentKey: err ? null : S.currentRegionKey, focusKey: focusKey });
		R.globe.setActive(!S.collapsed && !document.hidden);
	}

	function injectCss() {
		if (document.getElementById('carbon-oce-css')) return;
		var link = document.createElement('link');
		link.id = 'carbon-oce-css';
		link.rel = 'stylesheet';
		link.href = ROOT + 'openclash-earth.css?v=' + encodeURIComponent(VER);
		document.head.appendChild(link);
	}

	function loadScriptOnce(key, url) {
		if (R.scripts[key]) return R.scripts[key];
		R.scripts[key] = new Promise(function (resolve, reject) {
			var s = document.createElement('script');
			s.src = url;
			s.async = true;
			s.setAttribute('data-oce-script', key);
			s.onload = function () { resolve(true); };
			s.onerror = function () {
				if (s.parentNode) s.parentNode.removeChild(s);
				reject(new Error('script ' + key));
			};
			document.head.appendChild(s);
		});
		return R.scripts[key];
	}

	function loadGlobeDeps() {
		if (R.globeDeps) return R.globeDeps;
		var base = ROOT + 'openclash-earth/';
		var sv = '?v=' + encodeURIComponent(VER);
		// d3-geo's browser UMD reads d3-array from the same window.d3 namespace,
		// so d3-array must finish loading before d3-geo executes.
		var d3Array = loadScriptOnce('d3-array', base + 'vendor/d3-array.min.js' + sv);
		var d3Geo = d3Array.then(function () {
			return loadScriptOnce('d3-geo', base + 'vendor/d3-geo.min.js' + sv);
		});
		R.globeDeps = Promise.all([
			loadScriptOnce('regions', base + 'regions.js' + sv),
			d3Geo,
			loadScriptOnce('topojson', base + 'vendor/topojson-client.min.js' + sv),
			loadScriptOnce('globe', base + 'openclash-earth-globe.js' + sv)
		]).then(function () {
			return fetch(base + 'world-110m.json' + sv, { credentials: 'same-origin', cache: 'force-cache' })
				.then(function (r) {
					if (!r.ok) throw new Error('world ' + r.status);
					return r.json();
				});
		}).then(function (world) {
			if (!window.OCE_Globe || !window.d3 || !window.topojson) throw new Error('globe assets');
			return world;
		});
		return R.globeDeps;
	}

	function initGlobe() {
		if (R.globe || R.globeStarting || S.globeError) return;
		R.globeStarting = true;
		loadGlobeDeps().then(function (world) {
			R.globe = window.OCE_Globe.create(UI.wrap, UI.canvas, {
				world: world,
				t: t,
				isDark: function () { return document.documentElement.getAttribute('data-darkmode') === 'true'; },
				reducedMotion: REDUCED,
				onRegionClick: function (key) { focusRegionFromGlobe(key); }
			});
			R.globeStarting = false;
			S.globeReady = true;
			UI.loading.classList.add('oce-hide');
			UI.fallback.hidden = true;
			R.globe.setAutoRotate(S.autoRotate);
			syncGlobe();
		}).catch(function (err) {
			R.globeStarting = false;
			S.globeError = err || true;
			UI.loading.classList.add('oce-hide');
			UI.fallback.hidden = false;
			try { if (window.console && console.warn) console.warn('carbon10086 openclash earth: globe fallback', err && err.message ? err.message : err); } catch (e) {}
		});
	}

	/* ---------- Layout toggles & events ---------- */

	function toggleCollapse() {
		if (S.fullscreen) return;
		S.collapsed = !S.collapsed;
		storeSet('collapsed', S.collapsed ? '1' : '0');
		UI.card.classList.toggle('oce-collapsed', S.collapsed);
		renderControls();
		if (R.globe) R.globe.setActive(!S.collapsed && !document.hidden);
		if (!S.collapsed) {
			if (R.globe) R.globe.resize();
			renderList();
			syncGlobe();
			fetchSummary(false);
		}
	}

	function toggleFullscreen(force) {
		var next = typeof force === 'boolean' ? force : !S.fullscreen;
		if (next === S.fullscreen) return;
		if (next && S.collapsed) {
			S.collapsed = false;
			storeSet('collapsed', '0');
			UI.card.classList.remove('oce-collapsed');
		}
		S.fullscreen = next;
		UI.card.classList.toggle('oce-fullscreen', next);
		document.documentElement.classList.toggle('oce-lock', next);
		renderControls();
		if (R.globe) {
			R.globe.resize();
			R.globe.setActive(!S.collapsed && !document.hidden);
		}
		if (!next) renderList();
		syncGlobe();
	}

	function bindEvents() {
		UI.btnCollapse.addEventListener('click', toggleCollapse);
		UI.btnFull.addEventListener('click', function () { toggleFullscreen(); });
		UI.btnAuto.addEventListener('click', function () {
			if (REDUCED) return;
			S.autoRotate = !S.autoRotate;
			storeSet('autorotate', S.autoRotate ? '1' : '0');
			if (R.globe) R.globe.setAutoRotate(S.autoRotate);
			renderControls();
		});
		UI.btnRefresh.addEventListener('click', function () { fetchSummary(true); });
		UI.bannerRetry.addEventListener('click', function () { fetchSummary(true); });
		UI.search.addEventListener('input', function () {
			S.query = String(UI.search.value || '').trim().toLowerCase();
			renderList();
			syncGlobe();
		});
		UI.sort.addEventListener('change', function () {
			S.sort = UI.sort.value || 'default';
			renderList();
		});
		Object.keys(UI.chipBtns).forEach(function (k) {
			UI.chipBtns[k].addEventListener('click', function () {
				if (S.filter === k) return;
				S.filter = k;
				renderList();
				syncGlobe();
				renderControls();
			});
		});
		UI.btnTest.addEventListener('click', doTestGroup);
		UI.toastBtn.addEventListener('click', function () {
			var fn = S.toastAction;
			if (typeof fn === 'function') {
				hideToast();
				fn();
			}
		});
		UI.btnZoomIn.addEventListener('click', function () { if (R.globe) R.globe.zoomBy(1.35); });
		UI.btnZoomOut.addEventListener('click', function () { if (R.globe) R.globe.zoomBy(1 / 1.35); });
		UI.btnZoomReset.addEventListener('click', function () { if (R.globe) R.globe.resetView(); });
		document.addEventListener('keydown', function (ev) {
			if (ev.key !== 'Escape' && ev.key !== 'Esc') return;
			if (S.fullscreen) {
				ev.preventDefault();
				toggleFullscreen(false);
				return;
			}
			if (UI.mounted === 'floating' && UI.card && !UI.card.hidden) {
				ev.preventDefault();
				setStandaloneOpen(false);
			}
		});
		document.addEventListener('visibilitychange', function () {
			if (R.globe) R.globe.setActive(!S.collapsed && !document.hidden);
			if (!document.hidden && !S.collapsed) fetchSummary(false);
		});
		if (window.MutationObserver) {
			try {
				var mo = new MutationObserver(function () {
					if (R.globe) R.globe.refreshTheme();
					syncGlobe();
				});
				mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-darkmode'] });
			} catch (e) {}
		}
	}

	/* ---------- Mount & boot ---------- */

	function setStandaloneOpen(open) {
		UI.card.hidden = !open;
		if (UI.launcher) UI.launcher.hidden = !!open;
		if (UI.btnClose) UI.btnClose.hidden = !open;
		if (open) {
			if (R.globe) R.globe.resize();
			fetchSummary(false);
		}
	}

	function mountFallback() {
		var launcher = el('button', 'oce-launcher');
		launcher.type = 'button';
		launcher.title = t('title');
		launcher.setAttribute('aria-label', t('title'));
		launcher.setAttribute('aria-expanded', 'false');
		launcher.appendChild(icon('globe', 18));
		launcher.appendChild(el('span', null, t('title')));
		document.body.appendChild(launcher);
		UI.launcher = launcher;
		UI.card.classList.add('oce-standalone');
		document.body.appendChild(UI.card);
		setStandaloneOpen(false);
		launcher.addEventListener('click', function () {
			setStandaloneOpen(true);
			launcher.setAttribute('aria-expanded', 'true');
		});
		UI.btnClose.addEventListener('click', function () {
			setStandaloneOpen(false);
			launcher.setAttribute('aria-expanded', 'false');
			launcher.focus();
		});
	}

	/* OpenClash "contributors" card: avatars are fetched from github.com, which
	   is often unreachable. While a portrait is missing, data-oce-init drives a
	   CSS monogram disc (openclash-carbon.css) and the broken <img> is hidden;
	   both are undone as soon as the real portrait loads. */
	function initDevAvatars() {
		var cs = document.querySelectorAll('.developer-avatar-container');
		for (var i = 0; i < cs.length; i++) {
			(function (c) {
				if (c.getAttribute('data-oce-init') !== null) return;
				var img = c.querySelector('.developer-avatar');
				var lab = c.querySelector('.developer-label');
				var name = lab ? String(lab.textContent || '').trim() : '';
				/* the trailing "more" cell is a generated div, not an <img> */
				if (!img || !img.tagName || img.tagName.toLowerCase() !== 'img' || !name) return;
				var init = name.charAt(0).toUpperCase();
				/* missing: hide the broken <img> (browser alt-text / icon) and let
				   the CSS monogram disc stand in; loaded: undo both. */
				var missing = function () {
					c.setAttribute('data-oce-init', init);
					img.style.visibility = 'hidden';
				};
				var loaded = function () {
					c.removeAttribute('data-oce-init');
					img.style.visibility = '';
				};
				img.addEventListener('load', function () {
					if (img.naturalWidth > 0) loaded(); else missing();
				});
				img.addEventListener('error', missing);
				if (img.complete) {
					if (img.naturalWidth > 0) loaded(); else missing();
				} else {
					c.setAttribute('data-oce-init', init);
				}
			})(cs[i]);
		}
	}

	function boot() {
		if (window.__carbonOcEarthBooted) return;
		window.__carbonOcEarthBooted = true;
		injectCss();
		initDevAvatars();
		R.scripts = {};
		UI.card = buildCard();
		var anchor = document.querySelector('.oc > .main-cards-container') || document.querySelector('.oc .main-cards-container');
		if (anchor) {
			anchor.insertBefore(UI.card, anchor.firstChild);
			UI.mounted = 'card';
		} else {
			mountFallback();
			UI.mounted = 'floating';
		}
		bindEvents();
		renderAll();
		R.regionsP = loadScriptOnce('regions', ROOT + 'openclash-earth/regions.js?v=' + encodeURIComponent(VER)).catch(function () { return null; });
		R.regionsP.then(function () {
			if (!S.collapsed) fetchSummary(false);
			initGlobe();
		});
		setInterval(function () {
			if (!document.hidden && !S.collapsed && !S.loading) fetchSummary(false);
		}, 12000);
	}

	boot();
})();
