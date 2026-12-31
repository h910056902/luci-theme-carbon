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
			offlineDown: 'OpenClash 已停止，打开右上角开关即可启动', offlineNoCfg: '没有找到 OpenClash 配置，请先在 OpenClash 中启动一次',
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
			moreNodes: '+{n} 个', ariaList: '地区与节点列表',
			connected: '已连接', disconnected: '未连接', updatedAt: '{t} 更新',
			serviceStarting: '启动中…', serviceStopping: '停止中…', svcOn: '运行中', svcOff: '已停止', svcAria: 'OpenClash 总开关',
			svcStartOk: 'OpenClash 已启动', svcStopOk: 'OpenClash 已停止',
			svcStartFail: '启动超时，请查看 OpenClash 日志', svcStopFail: '停止超时，请稍后重试', svcBusy: '操作太快了，请稍等片刻',
			popBest: '最低 {v}', popHint: '节点列表已展开'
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
			offlineDown: 'OpenClash is stopped — use the switch above to start it', offlineNoCfg: 'No OpenClash configuration found. Start OpenClash once first.',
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
			moreNodes: '+{n} more', ariaList: 'Regions and nodes',
			connected: 'Connected', disconnected: 'Disconnected', updatedAt: 'Updated {t}',
			serviceStarting: 'Starting…', serviceStopping: 'Stopping…', svcOn: 'Running', svcOff: 'Stopped', svcAria: 'OpenClash master switch',
			svcStartOk: 'OpenClash started', svcStopOk: 'OpenClash stopped',
			svcStartFail: 'Start timed out — check the OpenClash log', svcStopFail: 'Stop timed out, try again later', svcBusy: 'Too fast — give it a moment',
			popBest: 'best {v}', popHint: 'Region opened in the list'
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
		check: '<path d="M20 6 9 17l-5-5"/>',
		power: '<path d="M12 3v9"/><path d="M6.5 6.6a8 8 0 1 0 11 0"/>',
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
		serviceBusy: false, serviceTarget: null, serviceTimer: null, popRegion: null,
		lastUpdate: 0, lastAttempt: 0, toastTimer: null, undo: null,
		collapsed: storeGet('collapsed') === '1',
		autoRotate: storeGet('autorotate') !== '0' && !REDUCED,
		globeError: false, globeReady: false,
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

		/* Header: globe mark + title + live connection pill, then the OpenClash
		   master switch, the latency test and the collapse chevron. */
		var head = el('div', 'oce-head');
		var titleWrap = el('div', 'oce-title');
		var logo = el('div', 'oce-logo');
		logo.appendChild(icon('globe', 20));
		var titles = el('div', 'oce-title-text');
		titles.appendChild(el('span', 'oce-title-name', t('title')));
		UI.status = el('button', 'oce-status oce-status-off');
		UI.status.type = 'button';
		UI.statusDot = el('i', 'oce-status-dot');
		UI.statusText = el('span', 'oce-status-text', t('disconnected'));
		UI.statusNode = el('span', 'oce-status-node', '');
		UI.statusNode.hidden = true;
		UI.status.appendChild(UI.statusDot);
		UI.status.appendChild(UI.statusText);
		UI.status.appendChild(UI.statusNode);
		titles.appendChild(UI.status);
		titleWrap.appendChild(logo);
		titleWrap.appendChild(titles);

		var actions = el('div', 'oce-head-actions');
		var sw = el('div', 'oce-switch');
		UI.switchLabel = el('span', 'oce-switch-label', 'OpenClash');
		UI.switchBtn = el('button', 'oce-toggle');
		UI.switchBtn.type = 'button';
		UI.switchBtn.setAttribute('role', 'switch');
		UI.switchBtn.setAttribute('aria-checked', 'false');
		UI.switchBtn.setAttribute('aria-label', t('svcAria'));
		UI.switchBtn.title = t('svcAria');
		UI.switchBtn.appendChild(el('span', 'oce-toggle-thumb'));
		sw.appendChild(UI.switchLabel);
		sw.appendChild(UI.switchBtn);
		actions.appendChild(sw);

		UI.btnTest = el('button', 'oce-btn oce-btn-primary oce-btn-test');
		UI.btnTest.type = 'button';
		UI.btnTest.appendChild(icon('zap', 14));
		UI.testLabel = el('span', null, t('test'));
		UI.btnTest.appendChild(UI.testLabel);
		actions.appendChild(UI.btnTest);

		UI.btnCollapse = iconButton('oce-icon-btn', S.collapsed ? t('expand') : t('collapse'), 'chevronUp', 17);
		actions.appendChild(UI.btnCollapse);

		UI.btnClose = iconButton('oce-icon-btn oce-close-btn', t('toastClose'), 'close', 17);
		UI.btnClose.hidden = true;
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

		/* Group pills + a single quiet update stamp. Search, sorting and filter
		   chips were dropped: the card keeps only the globe and the latency list. */
		var toolbar = el('div', 'oce-toolbar');
		UI.groups = el('div', 'oce-groups');
		UI.groups.setAttribute('role', 'tablist');
		UI.groups.setAttribute('aria-label', t('currentGroup'));
		UI.updated = el('span', 'oce-updated', t('updatedNever'));
		toolbar.appendChild(UI.groups);
		toolbar.appendChild(UI.updated);
		card.appendChild(toolbar);

		/* Main area: globe on the left, auto latency panel on the right */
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

		/* Click popover: names the region, shows a green "已连接" badge when the
		   clicked region is the live exit, otherwise the region's best latency.
		   It is anchored to the region marker on the globe (see positionPop). */
		UI.pop = el('div', 'oce-globe-pop');
		UI.pop.hidden = true;
		UI.pop.setAttribute('aria-live', 'polite');
		var popHead = el('div', 'oce-pop-head');
		UI.popDot = el('i', 'oce-pop-dot oce-dot-idle');
		UI.popTitle = el('b', 'oce-pop-title', '');
		UI.popBadge = el('span', 'oce-pop-badge');
		UI.popBadge.appendChild(icon('check', 11));
		UI.popBadge.appendChild(el('span', null, t('connected')));
		UI.popBadge.hidden = true;
		popHead.appendChild(UI.popDot);
		popHead.appendChild(UI.popTitle);
		popHead.appendChild(UI.popBadge);
		UI.popMeta = el('div', 'oce-pop-meta');
		UI.popMetaText = el('span', 'oce-pop-meta-text', '');
		UI.popDelay = el('span', 'oce-pop-delay', '');
		UI.popDelay.hidden = true;
		UI.popMeta.appendChild(UI.popMetaText);
		UI.popMeta.appendChild(UI.popDelay);
		UI.popHint = el('div', 'oce-pop-hint');
		UI.popSpin = el('i', 'oce-pop-spinner');
		UI.popSpin.hidden = true;
		UI.popHintText = el('span', 'oce-pop-hint-text', '');
		UI.popHint.appendChild(UI.popSpin);
		UI.popHint.appendChild(UI.popHintText);
		UI.pop.appendChild(popHead);
		UI.pop.appendChild(UI.popMeta);
		UI.pop.appendChild(UI.popHint);
		UI.wrap.appendChild(UI.pop);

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

		UI.panel = el('div', 'oce-panel');
		UI.current = el('div', 'oce-current oce-offline');
		var curTop = el('div', 'oce-current-top');
		var curState = el('span', 'oce-cur-state');
		curState.appendChild(el('i', 'oce-cur-dot'));
		UI.curStateText = el('span', null, t('disconnected'));
		curState.appendChild(UI.curStateText);
		UI.currentGroup = el('span', 'oce-current-group', '');
		curTop.appendChild(curState);
		curTop.appendChild(UI.currentGroup);
		UI.currentName = el('div', 'oce-current-name', '—');
		UI.currentMeta = el('div', 'oce-current-meta');
		UI.currentRo = el('div', 'oce-current-ro', t('roNote'));
		UI.currentRo.hidden = true;
		UI.current.appendChild(curTop);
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

	function isOnline() {
		return !!(S.data && S.data.ok === true && !S.offline);
	}

	function renderStatus() {
		var online = isOnline();
		var cur = online ? currentInfo() : null;
		UI.status.classList.toggle('oce-status-off', !online);
		UI.statusText.textContent = online ? t('connected') : t('disconnected');
		var show = online && cur && cur.raw && !(cur.parsed && cur.parsed.info);
		UI.statusNode.hidden = !show;
		UI.statusNode.textContent = show ? cur.label : '';
		UI.status.title = online ? (t('connected') + (cur && cur.raw ? ' · ' + cur.raw : '')) : t('disconnected');
		UI.status.disabled = !online || !cur || !(cur.parsed && cur.parsed.region);
		if (UI.launcher) UI.launcher.classList.toggle('oce-launcher-on', online);
	}

	function popIsTesting(reg) {
		if (S.testing) return true;
		if (S.testingNode) {
			var tn = S.nodeIndex[S.testingNode];
			var tr = tn && tn.parsed && tn.parsed.region;
			if (tr && reg && tr.id === reg.key) return true;
		}
		return false;
	}

	/* Anchor the popover above the region marker (flipping below when the top
	   edge is too close), clamped inside the globe box. Called again on every
	   globe frame so the card follows a fly-to or manual drag. */
	function positionPop() {
		if (!UI.pop || UI.pop.hidden || !S.popRegion) return;
		if (!R.globe || !R.globe.point) return;
		var pt = R.globe.point(S.popRegion);
		if (!pt) {
			UI.pop.classList.add('oce-pop-away');
			return;
		}
		UI.pop.classList.remove('oce-pop-away');
		var dims = UI.popDims;
		if (!dims || !dims.w) {
			dims = UI.popDims = { w: UI.pop.offsetWidth, h: UI.pop.offsetHeight };
		}
		var wrapW = UI.wrap.clientWidth, wrapH = UI.wrap.clientHeight;
		var pw = Math.min(dims.w, Math.max(0, wrapW - 16));
		var ph = dims.h;
		var gap = 15;
		var left = clamp(pt.x - pw / 2, 8, Math.max(8, wrapW - pw - 8));
		var below = pt.y - ph - gap < 8;
		var top = below ? pt.y + gap : pt.y - ph - gap;
		top = clamp(top, 8, Math.max(8, wrapH - ph - 8));
		var ax = clamp(pt.x - left, 18, Math.max(18, pw - 18));
		UI.pop.classList.toggle('oce-pop-below', below);
		UI.pop.style.transform = 'translate3d(' + Math.round(left) + 'px,' + Math.round(top) + 'px,0)';
		UI.pop.style.setProperty('--pop-arrow-x', Math.round(ax) + 'px');
	}

	function renderPop() {
		if (!UI.pop) return;
		var reg = S.popRegion ? findRegion(S.popRegion) : null;
		if (!isOnline() || !reg || reg.key === '__other') {
			UI.pop.hidden = true;
			UI.pop.classList.remove('oce-pop-away', 'oce-pop-below', 'oce-pop-testing');
			return;
		}
		UI.pop.hidden = false;
		UI.popDot.className = 'oce-pop-dot oce-dot-' + (reg.health || 'idle');
		UI.popTitle.textContent = reg.name;
		UI.popDelay.hidden = true;
		UI.popDelay.className = 'oce-pop-delay';
		if (reg.isCurrent) {
			var cur = currentInfo();
			UI.popBadge.hidden = false;
			var meta = (cur && cur.raw ? cur.label : '') || t('connected');
			UI.popMetaText.textContent = meta;
			if (cur && typeof cur.delay === 'number') {
				var cv = delayView({ delay: cur.delay, alive: true });
				UI.popDelay.textContent = cv.text;
				UI.popDelay.className = 'oce-pop-delay ' + cv.cls;
				UI.popDelay.hidden = false;
			}
		} else {
			UI.popBadge.hidden = true;
			UI.popMetaText.textContent = reg.count + ' ' + t('nodesUnit');
			if (reg.best != null) {
				var bv = delayView({ delay: reg.best, alive: true });
				UI.popDelay.textContent = t('popBest', { v: t('ms', { n: reg.best }) });
				UI.popDelay.className = 'oce-pop-delay ' + bv.cls;
				UI.popDelay.hidden = false;
			}
		}
		/* While a latency test is running, the hint slot turns into a live
		   "measuring" line; otherwise it points at the expanded list. */
		var testing = popIsTesting(reg);
		UI.pop.classList.toggle('oce-pop-testing', testing);
		UI.popSpin.hidden = !testing;
		if (testing) {
			UI.popHint.hidden = false;
			UI.popHintText.textContent = S.testingNode ? t('testingOne') : t('testing');
		} else if (reg.isCurrent) {
			UI.popHint.hidden = true;
		} else {
			UI.popHint.hidden = false;
			UI.popHintText.textContent = t('popHint');
		}
		UI.popDims = { w: UI.pop.offsetWidth, h: UI.pop.offsetHeight };
		positionPop();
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
		var bad = code === 'no_config' || code === 'denied';
		UI.banner.hidden = false;
		UI.banner.className = 'oce-banner ' + (bad ? 'oce-banner-bad' : 'oce-banner-warn');
		UI.bannerText.textContent = offlineMessage(code);
		UI.bannerRetry.textContent = S.serviceBusy ? (S.serviceTarget === 'start' ? t('serviceStarting') : t('serviceStopping')) : t('retry');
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
			pill.addEventListener('click', function () { onGroupClick(g.name); });
			UI.groups.appendChild(pill);
		});
	}

	function appendTags(container, parsed, skipRoute) {
		if (!parsed) return;
		if (parsed.tier) container.appendChild(el('span', 'oce-tag oce-tag-tier', parsed.tier));
		if (parsed.route && !skipRoute) container.appendChild(el('span', 'oce-tag oce-tag-route', parsed.route));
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
		var online = isOnline();
		var cur = online ? currentInfo() : null;
		UI.current.classList.toggle('oce-offline', !cur);
		UI.curStateText.textContent = cur ? t('connected') : t('disconnected');
		UI.currentGroup.textContent = cur ? cur.group.name : '';
		UI.currentGroup.title = cur ? cur.group.name : '';
		UI.currentGroup.hidden = !cur;
		UI.currentName.textContent = cur ? cur.label : '—';
		UI.currentName.title = cur && cur.raw ? cur.raw : '';
		UI.currentMeta.textContent = '';
		UI.currentMeta.hidden = !cur;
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
		renderStatus();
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
		if (reg.isCurrent) btn.appendChild(el('span', 'oce-region-cur', t('connected')));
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
		var testingThis = S.testingNode === n.name;
		var nodeEl = el('div', 'oce-node' + (isCurrent ? ' oce-current-node' : '') + (S.preview === n.name ? ' oce-preview' : '') + (testingThis ? ' oce-testing-row' : '') + (n.alive === false ? ' oce-down' : ''));
		nodeEl.setAttribute('data-node', n.name);
		UI.nodeEls[n.name] = nodeEl;
		var mainBtn = el('button', 'oce-node-main');
		mainBtn.type = 'button';
		mainBtn.title = n.name + (g.selectable ? '\n' + t('hintSwitch') : '\n' + t('roHint'));
		mainBtn.appendChild(el('span', 'oce-node-dot oce-dot-' + dv.health));
		var info = el('span', 'oce-node-info');
		var titleLine = el('span', 'oce-node-titleline');
		titleLine.appendChild(el('span', 'oce-node-name', nodeLabel(p)));
		if (p.route) titleLine.appendChild(el('span', 'oce-node-route', p.route));
		if (isCurrent) titleLine.appendChild(el('span', 'oce-current-chip', t('connected')));
		info.appendChild(titleLine);
		/* Extra tags only on the active or previewed row, keeping the list quiet. */
		if (isCurrent || S.preview === n.name) {
			var tags = el('span', 'oce-node-tags');
			appendTags(tags, p, true);
			if (n.type) tags.appendChild(el('span', 'oce-tag oce-tag-type', n.type));
			if (tags.childNodes.length) info.appendChild(tags);
		}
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
			var tb = el('button', 'oce-btn oce-btn-sm' + (testingThis ? ' oce-spinning' : ''), testingThis ? t('testingOne') : t('testOne'));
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
		/* First paint: bring the connected row into view (it usually sits a few
		   rows down inside its region). */
		if (!S._scrolledCur && g.now && UI.nodeEls[g.now]) {
			S._scrolledCur = true;
			var curEl = UI.nodeEls[g.now];
			requestAnimationFrame(function () {
				var lr = UI.list.getBoundingClientRect();
				var er = curEl.getBoundingClientRect();
				if (!lr.height || !er.height) return;
				if (er.top < lr.top + 30 || er.bottom > lr.bottom - 10) {
					UI.list.scrollTop += (er.top - lr.top) - 44;
				}
			});
		}
		renderUpdated();
	}

	function renderUpdated() {
		UI.updated.textContent = (S.lastUpdate && S.data && S.data.ok)
			? t('updatedAt', { t: fmtTime(S.lastUpdate) })
			: t('updatedNever');
	}

	function renderControls() {
		var off = !isOnline();
		var g = S.groupInfo;
		var busy = !!S.serviceBusy;
		UI.btnTest.disabled = off || !g || S.testing || S.switching || busy;
		UI.btnTest.classList.toggle('oce-spinning', !!S.testing);
		UI.testLabel.textContent = S.testing ? t('testing') : t('test');
		if (UI.card) UI.card.classList.toggle('oce-testing', !!S.testing);
		UI.switchBtn.disabled = busy || S.denied;
		UI.switchBtn.classList.toggle('oce-on', !off && !(busy && S.serviceTarget === 'stop'));
		UI.switchBtn.classList.toggle('oce-busy', busy);
		UI.switchBtn.setAttribute('aria-checked', off ? 'false' : 'true');
		UI.switchBtn.title = busy
			? (S.serviceTarget === 'start' ? t('serviceStarting') : t('serviceStopping'))
			: (off ? t('svcOff') : t('svcOn'));
		UI.switchLabel.classList.toggle('oce-busy', busy);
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
			S.popRegion = null;
			S.lastUpdate = 0;
			S.loaded = true;
			rebuild();
			renderAll();
		}
		serviceSettle(json);
	}

	function fetchSummary(force) {
		if (S.loading) {
			if (force) S.refreshQueued = true;
			return;
		}
		if (S.collapsed && !S.serviceBusy) return;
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

	function stopServicePoll() {
		if (S.serviceTimer) {
			clearInterval(S.serviceTimer);
			S.serviceTimer = null;
		}
	}

	function serviceSettle(json) {
		if (!S.serviceBusy) return;
		var running = !!(json && json.ok === true);
		if ((S.serviceTarget === 'start' && running) || (S.serviceTarget === 'stop' && !running)) {
			var was = S.serviceTarget;
			stopServicePoll();
			S.serviceBusy = false;
			S.serviceTarget = null;
			renderBanner();
			renderControls();
			renderStatus();
			showToast(was === 'start' ? t('svcStartOk') : t('svcStopOk'));
		}
	}

	/* OpenClash master switch: POST the service action, then poll /openclash
	   until the reported running state matches what was asked for. */
	function doServiceToggle() {
		if (S.serviceBusy) return;
		var op = isOnline() ? 'stop' : 'start';
		S.serviceBusy = true;
		S.serviceTarget = op;
		renderControls();
		apiRequest('POST', 'openclash-service', { op: op }).then(function (res) {
			if (!res || res.ok !== true) {
				S.serviceBusy = false;
				S.serviceTarget = null;
				renderControls();
				if (res && res.error === 'busy') showToast(t('svcBusy'), { error: true });
				else showToast(errorText(res && res.error, res), { error: true });
				return;
			}
			showToast(op === 'start' ? t('serviceStarting') : t('serviceStopping'), { duration: 2200 });
			var ticks = 0;
			stopServicePoll();
			S.serviceTimer = setInterval(function () {
				ticks++;
				fetchSummary(true);
				if (ticks >= 24 && S.serviceBusy) {
					var was = S.serviceTarget;
					stopServicePoll();
					S.serviceBusy = false;
					S.serviceTarget = null;
					renderControls();
					showToast(was === 'start' ? t('svcStartFail') : t('svcStopFail'), { error: true });
				}
			}, 1500);
		});
	}

	function focusCurrent() {
		var cur = currentInfo();
		if (!cur || !cur.parsed || !cur.parsed.region) return;
		var key = cur.parsed.region.id;
		S.focusRegion = key;
		S.open[key] = true;
		S.preview = null;
		S.popRegion = key;
		renderList();
		syncGlobe();
		var elm = UI.regionEls && UI.regionEls[key];
		if (elm) ensureListVisible(elm, true);
		if (R.globe && !S.collapsed) {
			var z = R.globe.getZoom ? R.globe.getZoom() : 1;
			R.globe.focus(cur.parsed.region.lat, cur.parsed.region.lon, Math.max(1.9, Math.min(z, 2.4)));
		}
	}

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
			if (target.parsed && target.parsed.region) {
				S.focusRegion = target.parsed.region.id;
				S.popRegion = target.parsed.region.id;
			}
			S.undo = { group: g.name, oldName: prevNow, newName: name };
			rebuild();
			renderAll();
			if (target.parsed && target.parsed.region && R.globe && !S.collapsed) {
				var tz = R.globe.getZoom ? R.globe.getZoom() : 1;
				R.globe.focus(target.parsed.region.lat, target.parsed.region.lon, Math.max(1.8, tz));
			}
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
		syncGlobe();
		/* Pull back to the whole globe so the sweep visibly crosses every region. */
		if (R.globe && R.globe.getZoom && R.globe.getZoom() > 1.35 && !S.collapsed) R.globe.resetView();
		apiRequest('POST', 'openclash-delay', { group: g.name }).then(function (res) {
			S.testing = false;
			renderControls();
			if (!res || res.ok !== true) {
				renderList();
				renderControls();
				syncGlobe();
				showToast(errorText(res && res.error, res), { error: true });
				return;
			}
			var n = applyDelays(res.delays || {});
			if (!n) {
				renderList();
				renderControls();
				syncGlobe();
			}
			showToast(t('testDone', { n: n }));
			fetchSummary(true);
		});
	}

	function doTestNode(name) {
		var g = S.groupInfo;
		if (!g || S.testingNode) return;
		S.testingNode = name;
		/* Fly the globe to the node being probed. */
		var tn = S.nodeIndex[name];
		if (tn && tn.parsed.region && R.globe && !S.collapsed) {
			S.focusRegion = tn.parsed.region.id;
			S.open[S.focusRegion] = true;
			S.popRegion = S.focusRegion;
			var tz = R.globe.getZoom ? R.globe.getZoom() : 1;
			R.globe.focus(tn.parsed.region.lat, tn.parsed.region.lon, Math.max(1.8, Math.min(tz, 2.6)));
		}
		renderList();
		syncGlobe();
		apiRequest('POST', 'openclash-delay', { group: g.name, name: name }).then(function (res) {
			S.testingNode = null;
			if (!res || res.ok !== true) {
				renderList();
				renderControls();
				syncGlobe();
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
			syncGlobe();
			/* Result ring on the globe: green for a reply, red for a timeout. */
			var probed = S.nodeIndex[name];
			if (R.globe && probed && probed.parsed && probed.parsed.region) {
				R.globe.flash(probed.parsed.region.id, !!d);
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
		S._scrolledCur = false;
		S.preview = null;
		S.focusRegion = null;
		S.popRegion = null;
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
			S.popRegion = S.focusRegion;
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
		var wasOpen = isRegionOpen(key);
		S.open[key] = !wasOpen;
		if (!S.open[key] && S.focusRegion === key) S.focusRegion = null;
		if (S.open[key]) {
			S.popRegion = key;
			var reg = findRegion(key);
			if (reg && reg.lat != null && R.globe && !S.collapsed) {
				var z = R.globe.getZoom ? R.globe.getZoom() : 1;
				R.globe.focus(reg.lat, reg.lon, Math.max(1.7, z));
			}
		} else if (S.popRegion === key) {
			S.popRegion = null;
		}
		renderList();
		syncGlobe();
	}

	function focusRegionFromGlobe(key) {
		var reg = findRegion(key);
		if (!reg || reg.key === '__other') return;
		S.focusRegion = key;
		S.open[key] = true;
		S.preview = null;
		S.popRegion = key;
		renderList();
		syncGlobe();
		var elm = UI.regionEls && UI.regionEls[key];
		if (elm) ensureListVisible(elm, true);
		if (reg.lat != null && R.globe && !S.collapsed) {
			var z = R.globe.getZoom ? R.globe.getZoom() : 1;
			R.globe.focus(reg.lat, reg.lon, Math.max(1.9, Math.min(z, 2.6)));
		}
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
		var testKey = null;
		if (S.testingNode && S.nodeIndex[S.testingNode] && S.nodeIndex[S.testingNode].parsed.region) {
			testKey = S.nodeIndex[S.testingNode].parsed.region.id;
		}
		R.globe.setRegions(markers, {
			currentKey: err ? null : S.currentRegionKey,
			focusKey: focusKey,
			scanning: !!S.testing,
			testKey: testKey
		});
		R.globe.setActive(!S.collapsed && !document.hidden);
		renderPop();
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
				onRegionClick: function (key) { focusRegionFromGlobe(key); },
				onFrame: function () { if (S.popRegion && UI.pop && !UI.pop.hidden) positionPop(); }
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
		S.collapsed = !S.collapsed;
		storeSet('collapsed', S.collapsed ? '1' : '0');
		UI.card.classList.toggle('oce-collapsed', S.collapsed);
		if (S.collapsed) {
			S.popRegion = null;
			renderPop();
		}
		renderControls();
		if (R.globe) R.globe.setActive(!S.collapsed && !document.hidden);
		if (!S.collapsed) {
			if (R.globe) R.globe.resize();
			renderList();
			syncGlobe();
			fetchSummary(false);
		}
	}

	function bindEvents() {
		UI.btnCollapse.addEventListener('click', toggleCollapse);
		UI.switchBtn.addEventListener('click', doServiceToggle);
		UI.status.addEventListener('click', focusCurrent);
		UI.bannerRetry.addEventListener('click', function () { fetchSummary(true); });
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
		/* Dragging or clicking empty ocean dismisses the region popover. */
		UI.canvas.addEventListener('pointerdown', function () {
			if (S.popRegion) {
				S.popRegion = null;
				renderPop();
			}
		});
		document.addEventListener('keydown', function (ev) {
			if (ev.key !== 'Escape' && ev.key !== 'Esc') return;
			if (S.popRegion) {
				S.popRegion = null;
				renderPop();
				return;
			}
			if (UI.mounted === 'floating' && UI.card && !UI.card.hidden) {
				ev.preventDefault();
				setStandaloneOpen(false);
				if (UI.launcher) {
					UI.launcher.setAttribute('aria-expanded', 'false');
					UI.launcher.focus();
				}
			}
		});
		document.addEventListener('visibilitychange', function () {
			if (R.globe) R.globe.setActive(!S.collapsed && !document.hidden);
			if (!document.hidden && (!S.collapsed || S.serviceBusy)) fetchSummary(false);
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
		open = !!open;
		UI.card.hidden = !open;
		if (UI.launcher) {
			UI.launcher.hidden = open;
			UI.launcher.setAttribute('aria-expanded', open ? 'true' : 'false');
		}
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
		launcher.appendChild(el('span', 'oce-launcher-text', t('title')));
		/* Live connection dot: green while OpenClash is running. */
		launcher.appendChild(el('i', 'oce-launcher-dot'));
		document.body.appendChild(launcher);
		UI.launcher = launcher;
		UI.card.classList.add('oce-standalone');
		if (UI.btnCollapse) UI.btnCollapse.hidden = true;
		document.body.appendChild(UI.card);
		setStandaloneOpen(false);
		launcher.addEventListener('click', function () {
			setStandaloneOpen(true);
		});
		UI.btnClose.addEventListener('click', function () {
			setStandaloneOpen(false);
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
