/* Carbon 10086 — OpenClash "Earth" workbench (scheme B: globe + drawer + media).
   Scoped to admin/services/openclash* pages only. Talks to the same-origin
   carbon-api endpoints (openclash, openclash-select, openclash-delay,
   openclash-service, ocspeed, ocspeed-run, ocspeed-media). Never touches /ocspeed. */
(function () {
	'use strict';

	var dp = (document.body && document.body.getAttribute('data-page')) || '';
	var PATH = location.pathname || '';
	if (!/^admin-services-openclash/.test(dp) && !/\/admin\/services\/openclash(?:\/|$)/.test(PATH)) return;
	if (/\/ocspeed(?:\/|$)/.test(PATH)) return;
	if (window.__carbonOcEarthBooted) return;
	window.__carbonOcEarthBooted = true;

	var SCRIPT = document.currentScript || (function () {
		var ss = document.getElementsByTagName('script');
		for (var i = ss.length - 1; i >= 0; i--) {
			if (ss[i].src && /openclash-earth\.js/.test(ss[i].src)) return ss[i];
		}
		return null;
	})();
	var ROOT = (SCRIPT && SCRIPT.src) ? SCRIPT.src.replace(/[?#].*$/, '').replace(/openclash-earth\.js$/, '') : '/luci-static/carbon/';
	var VER = (SCRIPT && SCRIPT.src && (SCRIPT.src.match(/[?&]v=([^&#]+)/) || [])[1]) || '';
	var API_BASE = '/cgi-bin/luci/carbon-api/';
	var LS = 'carbon10086.oce.';
	var overview = dp === 'admin-services-openclash' || (!dp && /\/admin\/services\/openclash\/?$/.test(PATH));
	var isSub = !overview;
	var REDUCED = false;
	try { REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}
	var LANG = (document.documentElement.getAttribute('lang') || 'zh').toLowerCase().indexOf('en') === 0 ? 'en' : 'zh';

	function storeGet(k) { try { return window.localStorage.getItem(LS + k); } catch (e) { return null; } }
	function storeSet(k, v) { try { window.localStorage.setItem(LS + k, String(v)); } catch (e) {} }

	var STR = {
		zh: {
			earthTitle: '地球选节点', mediaTitle: '流媒体解锁',
			autoTest: '自动测速', autoTesting: '测速中…', autoLocked: '自动测速进行中',
			autoDoneKeep: '测速完成，保持当前节点', autoSwitched: '已切换到 {name}', autoFailed: '自动测速未完成，请重试',
			autoUnavailable: '未找到自动测速脚本', autoRate: '测速太频繁，请 {s} 秒后再试',
			autoBtnTitleOn: '立即测速并切换（与 ocspeed 页面「测速并切换」同一套逻辑）· 定时自动测速已开启：每 {n} 分钟',
			autoBtnTitleOff: '立即测速并切换（与 ocspeed 页面「测速并切换」同一套逻辑）· 定时自动测速已关闭',
			schedTitle: '定时自动测速', schedOn: '已开启 · 每 {n} 分钟', schedOff: '已关闭', schedLoading: '读取中…',
			schedSync: '与 ocspeed 页面「自动测速」同步', schedTarget: '目标组 {g}',
			schedAria: '定时自动测速开关（与 ocspeed 页面同步）',
			schedOnToast: '已开启定时自动测速 · 每 {n} 分钟', schedOffToast: '已关闭定时自动测速', schedFail: '切换定时自动测速失败，请重试',
			autoRotateTitle: '地球自转', autoRotateOn: '已开启', autoRotateOff: '已关闭', autoRotateAria: '地球自转开关',
			autoRotateOnToast: '已开启地球自转', autoRotateOffToast: '已关闭地球自转',
			connected: '已连接', disconnected: '未连接', connecting: '连接中…',
			current: '当前出口', nodeList: '节点列表', nodeListBtn: '节点列表 · {n} 个区域', regionsCount: '{n} 个区域',
			testLatency: '测试延迟', testing: '测速中…',
			lockedNote: '自动测速进行中 · 节点切换与延迟测试已锁定',
			roNote: '只读组：可测速，不能手动切换',
			availNodes: '可用节点', blockedLabel: '已屏蔽', regionsStat: '落地区域', serviceProbe: '服务探测', unitItem: '项',
			lastAuto: '上次自动测速', lastAutoNone: '尚无自动测速记录',
			lastAutoKeep: '结果：保持当前节点 {name}，耗时 {s} 秒', lastAutoSwitch: '结果：已切换到 {name}，耗时 {s} 秒',
			drawerTitle: '节点列表', drawerFoot: '收藏 / 屏蔽标记来自 ocspeed（只读）· 点击节点行切换出口',
			favTitle: '已收藏', blockedTitle: '已屏蔽', blockedTag: '已屏蔽', currentTag: '当前', connectedTag: '已连接',
			updatedAt: '{t} 更新', updatedNever: '尚未更新', updatedLoading: '读取中…',
			noNodes: '当前组没有可显示的节点', nodeLoading: '正在读取节点…',
			other: '未识别地区', otherSub: '名称里没有找到地区',
			nodesUnit: '个节点', regionsUnit: '个地区', best: '最佳', clusterHint: '点击放大查看', clickRegion: '点击聚焦到列表',
			switchNode: '切换到此节点', testNode: '测试延迟',
			retry: '重试', loading: '正在连接 OpenClash…',
			globeHint: '拖动旋转 · 滚轮缩放 · 点击区域聚焦', zoomIn: '放大', zoomOut: '缩小', resetView: '重置视角',
			globeLoading: '正在加载地球…', globeFallback: '地球资源加载失败，已切换为列表模式（仍可选择节点）',
			moreAria: '更多操作', collapse: '收起面板', expand: '展开面板', refreshState: '刷新状态',
			ms: '{n} ms', testDone: '测速完成：{n} 个节点有结果', testNodeDone: '{name}：{v}', testNodeFail: '{name}：超时或不可用',
			switched: '已切换到 {name}', undone: '已撤销切换', undo: '撤销',
			offlineDown: 'OpenClash 已停止，打开右上角开关即可启动', offlineNoCfg: '没有找到 OpenClash 配置，请先在 OpenClash 中启动一次',
			offlineTimeout: '读取 OpenClash 状态超时，请重试', offlineUpstream: '本机 Clash API 返回异常，请检查 OpenClash 日志',
			offlineNetwork: '连接路由器接口失败，请检查网络后重试', offlineDenied: '登录已过期，请刷新页面重新登录',
			errClashDown: 'OpenClash 未运行或无法连接，请稍后重试', errTimeout: '请求超时，请重试', errRate: '测速太频繁，请 {s} 秒后再试',
			errBadNode: '该节点不在当前组中，请刷新后重试', errBadGroup: '代理组不存在，请刷新后重试', errReadonly: '该组是自动选择组，不能手动指定节点',
			errBlocked: '该节点已被屏蔽，无法切换或测速', errBusy: '操作进行中，请稍候', errUpstream: 'Clash API 返回异常，请重试',
			errDenied: '登录已过期，请刷新页面重新登录', errNetwork: '网络请求失败，请重试', errUnknown: '操作失败，请重试',
			serviceStarting: '启动中…', serviceStopping: '停止中…', svcOn: '运行中', svcOff: '已停止', svcAria: 'OpenClash 总开关',
			svcStartOk: 'OpenClash 已启动', svcStopOk: 'OpenClash 已停止',
			svcStartFail: '启动超时，请查看 OpenClash 日志', svcStopFail: '停止超时，请稍后重试', svcBusy: '操作太快了，请稍等片刻',
			mediaNote: '延迟为节点到站点的可达延迟，不等同于地区解锁能力', refresh: '刷新',
			availNodesChip: '个可用节点', blockedNodesChip: '个已屏蔽', servicesChip: '项服务', groupChip: '分组', fullMatrix: '完整矩阵',
			secVideo: '视频流媒体', secAI: 'AI 服务',
			aiPanelTitle: 'AI 延迟明细', aiPanelSub: '按节点到站点的延迟升序 · 每列取前 8 名可用节点，屏蔽节点不参与排行',
			aiLegend: '当前出口节点高亮 · 已屏蔽节点不参与排行', aiAvail: '{n} 可用 · 最佳 {v}',
			liveOk: '实时可达 · {v}', liveBad: '实时不可达', gemState: '{t} 自动检测 · 当前出口 {v}', reachable: '可达', unreachable: '不可达',
			timeoutN: '{n} 超时', timeoutZero: '0 超时', availWord: '可用',
			matrixCtaTitle: '完整延迟矩阵', matrixCtaSub: '{n} 个可用节点 × {s} 项服务 · 含超时 / 不可达、收藏 / 屏蔽 / 当前出口标记',
			matrixCtaBtn: '查看全部节点明细', matrixTitle: '节点 × 服务 热力矩阵',
			matrixSub: '{n} 个可用节点 × {s} 项服务 · 按 AI 中位延迟升序 · {t} 更新',
			close: '关闭', matrixFootCur: '当前出口高亮', matrixFootAvail: '可用节点', matrixFootScroll: '滚动查看全部 {n} 行 · 表头吸顶',
			matrixColNode: '节点', legendTimeout: '超时 / 不可达',
			matrixLoading: '正在读取矩阵…', matrixEmptyTitle: '暂无矩阵数据',
			matrixEmptySub: '等待流媒体探测完成后显示节点 × 服务延迟。',
			mediaLoadingTitle: '正在读取流媒体探测数据…', mediaLoadingSub: '首次读取可能需要几秒钟。',
			mediaErrTitle: '读取流媒体探测失败', mediaRetry: '重试',
			mediaEmptyTitle: '尚无流媒体探测数据', mediaEmptySub: '等待 ocspeed 完成一次流媒体探测后，这里会显示各站点的可达延迟。',
			mediaRefreshFail: '刷新失败，当前显示上次探测结果', empty: '暂无可用节点'
		},
		en: {
			earthTitle: 'Earth Node Picker', mediaTitle: 'Streaming Unlock',
			autoTest: 'Auto test', autoTesting: 'Testing…', autoLocked: 'Auto test in progress',
			autoDoneKeep: 'Test finished — keeping the current node', autoSwitched: 'Switched to {name}', autoFailed: 'Auto test did not complete — please retry',
			autoUnavailable: 'Auto-test script not found', autoRate: 'Testing too often, retry in {s}s',
			autoBtnTitleOn: 'Run test and switch now (same as the ocspeed page) · scheduled auto test on: every {n} min',
			autoBtnTitleOff: 'Run test and switch now (same as the ocspeed page) · scheduled auto test off',
			schedTitle: 'Scheduled auto test', schedOn: 'On · every {n} min', schedOff: 'Off', schedLoading: 'Loading…',
			schedSync: 'Synced with the ocspeed page auto test', schedTarget: 'target {g}',
			schedAria: 'Scheduled auto test switch (synced with the ocspeed page)',
			schedOnToast: 'Scheduled auto test enabled · every {n} min', schedOffToast: 'Scheduled auto test disabled', schedFail: 'Failed to toggle scheduled auto test, please retry',
			autoRotateTitle: 'Earth auto-rotate', autoRotateOn: 'On', autoRotateOff: 'Off', autoRotateAria: 'Earth auto-rotate switch',
			autoRotateOnToast: 'Earth auto-rotate enabled', autoRotateOffToast: 'Earth auto-rotate disabled',
			connected: 'Connected', disconnected: 'Disconnected', connecting: 'Connecting…',
			current: 'Current exit', nodeList: 'Node list', nodeListBtn: 'Node list · {n} regions', regionsCount: '{n} regions',
			testLatency: 'Test latency', testing: 'Testing…',
			lockedNote: 'Auto test running · switching and latency tests are locked',
			roNote: 'Read-only group: testing allowed, switching is not',
			availNodes: 'Available', blockedLabel: 'Blocked', regionsStat: 'Regions', serviceProbe: 'Services', unitItem: 'svc',
			lastAuto: 'Last auto test', lastAutoNone: 'No auto-test record yet',
			lastAutoKeep: 'Result: kept {name} · {s}s', lastAutoSwitch: 'Result: switched to {name} · {s}s',
			drawerTitle: 'Node list', drawerFoot: 'Favorite / blocked marks come from ocspeed (read-only) · click a node row to switch',
			favTitle: 'Favorite', blockedTitle: 'Blocked', blockedTag: 'Blocked', currentTag: 'Current', connectedTag: 'Connected',
			updatedAt: 'Updated {t}', updatedNever: 'Not updated yet', updatedLoading: 'Loading…',
			noNodes: 'No nodes to show in this group', nodeLoading: 'Loading nodes…',
			other: 'Unknown region', otherSub: 'No region found in the name',
			nodesUnit: 'nodes', regionsUnit: 'regions', best: 'best', clusterHint: 'Click to zoom in', clickRegion: 'Click to focus in the list',
			switchNode: 'Switch to this node', testNode: 'Test latency',
			retry: 'Retry', loading: 'Connecting to OpenClash…',
			globeHint: 'Drag to rotate · Scroll to zoom · Click a region to focus', zoomIn: 'Zoom in', zoomOut: 'Zoom out', resetView: 'Reset view',
			globeLoading: 'Loading globe…', globeFallback: 'Globe assets failed to load — list mode is active and still usable',
			moreAria: 'More actions', collapse: 'Collapse panel', expand: 'Expand panel', refreshState: 'Refresh state',
			ms: '{n} ms', testDone: 'Test finished: {n} nodes responded', testNodeDone: '{name}: {v}', testNodeFail: '{name}: timeout or unavailable',
			switched: 'Switched to {name}', undone: 'Switch undone', undo: 'Undo',
			offlineDown: 'OpenClash is stopped — use the switch above to start it', offlineNoCfg: 'No OpenClash configuration found. Start OpenClash once first.',
			offlineTimeout: 'Reading OpenClash state timed out, please retry', offlineUpstream: 'Local Clash API returned an error, check OpenClash logs',
			offlineNetwork: 'Cannot reach the router API, check the network and retry', offlineDenied: 'Session expired, reload the page and sign in again',
			errClashDown: 'OpenClash is not running or unreachable, try again later', errTimeout: 'Request timed out, please retry', errRate: 'Testing too often, retry in {s}s',
			errBadNode: 'Node is not in the current group, refresh and retry', errBadGroup: 'Proxy group no longer exists, refresh and retry', errReadonly: 'This is an automatic group; nodes cannot be set manually',
			errBlocked: 'This node is blocked and cannot be switched or tested', errBusy: 'An operation is in progress, please wait', errUpstream: 'Clash API returned an error, please retry',
			errDenied: 'Session expired, reload the page and sign in again', errNetwork: 'Network request failed, please retry', errUnknown: 'Operation failed, please retry',
			serviceStarting: 'Starting…', serviceStopping: 'Stopping…', svcOn: 'Running', svcOff: 'Stopped', svcAria: 'OpenClash master switch',
			svcStartOk: 'OpenClash started', svcStopOk: 'OpenClash stopped',
			svcStartFail: 'Start timed out — check the OpenClash log', svcStopFail: 'Stop timed out, try again later', svcBusy: 'Too fast — give it a moment',
			mediaNote: 'Latency is the node-to-site reachability delay, not region unlock capability', refresh: 'Refresh',
			availNodesChip: 'available nodes', blockedNodesChip: 'blocked', servicesChip: 'services', groupChip: 'Group', fullMatrix: 'Full matrix',
			secVideo: 'Video streaming', secAI: 'AI services',
			aiPanelTitle: 'AI latency detail', aiPanelSub: 'Sorted by node-to-site latency · top 8 available nodes per column; blocked nodes excluded',
			aiLegend: 'Current exit highlighted · blocked nodes excluded', aiAvail: '{n} available · best {v}',
			liveOk: 'Live reachable · {v}', liveBad: 'Live unreachable', gemState: 'Auto check {t} · exit {v}', reachable: 'reachable', unreachable: 'unreachable',
			timeoutN: '{n} timeouts', timeoutZero: '0 timeouts', availWord: 'available',
			matrixCtaTitle: 'Full latency matrix', matrixCtaSub: '{n} available nodes × {s} services · includes timeout / unreachable, favorite / blocked / current exit marks',
			matrixCtaBtn: 'View all node details', matrixTitle: 'Node × service heat matrix',
			matrixSub: '{n} available nodes × {s} services · sorted by AI median latency · updated {t}',
			close: 'Close', matrixFootCur: 'Current exit', matrixFootAvail: 'Available node', matrixFootScroll: 'Scroll to view all {n} rows · sticky header',
			matrixColNode: 'Node', legendTimeout: 'Timeout / unreachable',
			matrixLoading: 'Loading matrix…', matrixEmptyTitle: 'No matrix data',
			matrixEmptySub: 'Node × service latency appears once the media probe is ready.',
			mediaLoadingTitle: 'Loading media probe data…', mediaLoadingSub: 'The first read may take a few seconds.',
			mediaErrTitle: 'Failed to read media probe', mediaRetry: 'Retry',
			mediaEmptyTitle: 'No media probe data yet', mediaEmptySub: 'Once ocspeed completes a media probe, per-site reachability delays appear here.',
			mediaRefreshFail: 'Refresh failed — showing the previous probe result', empty: 'No available nodes'
		}
	};

	function t(key, vars) {
		var s = (STR[LANG] && STR[LANG][key]) || STR.zh[key] || key;
		if (vars) s = s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? String(vars[k]) : m; });
		return s;
	}
	function regionName(reg, alt) {
		if (!reg) return t('other');
		if (alt) return LANG === 'en' ? reg.zh : reg.en;
		return LANG === 'en' ? reg.en : reg.zh;
	}
	function pad2(n) { return (n < 10 ? '0' : '') + n; }
	function timeStr(ts) {
		if (!ts) return '';
		try {
			var d = new Date(ts * 1000);
			if (isNaN(d.getTime())) return '';
			return pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
		} catch (e) { return ''; }
	}
	function hmStr(ts) {
		var s = timeStr(ts);
		return s ? s.slice(0, 5) : '';
	}
	function esc(s) {
		return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
	}
	function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

	var ICONS = {
		globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/>',
		bolt: '<path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12L13 2z" fill="currentColor" stroke="none"/>',
		activity: '<path d="M3 12h4l2.5-7 5 14 2.5-7h4"/>',
		'chevron-up': '<path d="m6 14 6-6 6 6"/>',
		'chevron-down': '<path d="m6 10 6 6 6-6"/>',
		'chevron-right': '<path d="m9 6 6 6-6 6"/>',
		refresh: '<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4"/>',
		swap: '<path d="M7 4 3 8l4 4M3 8h15M17 20l4-4-4-4M21 16H6"/>',
		star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-3.4-4.4 6.1-.9L12 3z" fill="currentColor" stroke="none"/>',
		ban: '<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>',
		lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
		spark: '<path d="M12 2c.6 4.8 2.2 7.4 8 10-5.8 2.6-7.4 5.2-8 10-.6-4.8-2.2-7.4-8-10 5.8-2.6 7.4-5.2 8-10z" fill="currentColor" stroke="none"/>',
		grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
		list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
		clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
		x: '<path d="M6 6l12 12M18 6 6 18"/>',
		check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
		'check-circle': '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16 9.5"/>',
		more: '<circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
		loader: '<path d="M12 3a9 9 0 1 0 9 9"/>',
		'arrow-right': '<path d="M4 12h15M13 6l6 6-6 6"/>',
		table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 4v16"/>'
	};

	function icon(name, size, cls) {
		var px = size || 16;
		return '<svg class="oce-svg' + (cls ? ' ' + cls : '') + '" width="' + px + '" height="' + px + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
	}

	var MONO = {
		YouTube: '<span class="mono yt"><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M8 5.5v13l11-6.5-11-6.5z" fill="#fff"/></svg></span>',
		Netflix: '<span class="mono nf">N</span>',
		'Disney+': '<span class="mono dp">D+</span>',
		Gemini: '<span class="mono gm">' + icon('spark', 17) + '</span>',
		ChatGPT: '<span class="mono gpt"><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M12 4.3c1.8 0 3.1 1.2 3.4 2.7 1.6.3 2.7 1.6 2.7 3.4 0 1.2-.6 2.2-1.5 2.8.4 1.6-.5 3.4-2.2 4-1 .4-2 .2-2.8-.4-.8.6-1.9.7-2.9.2-1.6-.8-2.2-2.5-1.8-4-.9-.7-1.4-1.8-1.3-2.9.1-1.7 1.5-3 3.1-3.2.5-1.5 1.8-2.6 3.3-2.6z" fill="none" stroke="#fff" stroke-width="1.5"/><circle cx="12" cy="12" r="2.2" fill="#fff"/></svg></span>',
		Claude: '<span class="mono cl"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 3.5v17M4.7 7.7l14.6 8.6M19.3 7.7 4.7 16.3" fill="none" stroke="#c85a32" stroke-width="2.4" stroke-linecap="round"/></svg></span>'
	};
	function mono(name) {
		return MONO[name] || '<span class="mono bd">' + esc(String(name || '?').slice(0, 2)) + '</span>';
	}

	/* ---------- Node name parsing ---------- */

	var RE_INFO = /剩余流量|套餐到期|过期时间|到期时间|流量重置|官网|无法使用|升级客户端|请升级|Traffic|Expire|Reset|Website|客服|过期|到期|自动选择|延迟最低|故障转移|负载均衡/i;
	var RE_BUILTIN = /^(DIRECT|REJECT|REJECT-DROP|PASS|COMPATIBLE|GLOBAL|PASSRULE)$/i;
	var parseCache = Object.create(null);

	function parseNode(name) {
		if (Object.prototype.hasOwnProperty.call(parseCache, name)) return parseCache[name];
		var raw = String(name == null ? '' : name);
		var s = raw.trim();
		var out = {
			raw: raw, full: raw, info: false, region: null, regionId: null, place: '', num: '', variant: '',
			tier: '', prefix: '', route: '', rate: '', cat: '', tags: [], short: s, compact: s
		};
		if (!s || RE_INFO.test(s) || RE_BUILTIN.test(s)) {
			out.info = true; parseCache[name] = out; return out;
		}
		var parts = s.split('|').map(function (x) { return x.trim(); }).filter(function (x) { return x !== ''; });
		if (!parts.length) { out.info = true; parseCache[name] = out; return out; }
		if (/^L\d+$/i.test(parts[0])) { out.tier = parts[0].toUpperCase(); out.prefix = out.tier; } else { out.prefix = parts[0]; }
		var place = parts[1] || parts[0];
		out.place = place;
		var rest = parts.slice(2);
		rest.forEach(function (tok) {
			if (/^\d+(?:\.\d+)?x$/i.test(tok)) out.rate = tok;
			else if (tok === '直连' || tok === '中转' || tok === '专线') out.route = tok;
			else if (tok) out.tags.push(tok);
		});
		if (!out.route && place.indexOf('专线') >= 0) out.route = '专线';
		if (out.tags.length) out.cat = out.tags[0];
		var m = place.match(/^(.*?)(\d+)$/);
		out.num = m ? m[2] : '';
		var aliases = window.OCE_ALIASES || [];
		var norm = window.OCE_REGION_NORM ? window.OCE_REGION_NORM(place) : place;
		var hit = null, hitLen = 0;
		for (var i = 0; i < aliases.length; i++) {
			var a = aliases[i], al = a.alias;
			if (al.length > norm.length) continue;
			if (a.ascii) {
				if (norm.slice(0, al.length).toLowerCase() !== al.toLowerCase()) continue;
				var nx = norm.charAt(al.length);
				if (al.length < 4 && nx && !/[0-9]/.test(nx)) continue;
			} else if (norm.slice(0, al.length) !== al) continue;
			hit = a.reg; hitLen = al.length; break;
		}
		if (!hit && norm) {
			for (var j = 0; j < aliases.length; j++) {
				var b = aliases[j];
				if (b.ascii || b.alias.length < 2) continue;
				var idx = norm.indexOf(b.alias);
				if (idx > 0) { hit = b.reg; hitLen = idx + b.alias.length; break; }
			}
		}
		if (hit) {
			out.region = hit; out.regionId = hit.id;
			var rem = norm.slice(hitLen).replace(/\d+$/, '');
			if (out.route && rem === out.route) rem = '';
			out.variant = rem;
			var regNm = regionName(hit);
			var tail = (out.variant && !out.route && LANG !== 'en') ? out.variant : '';
			out.short = (regNm + tail + (out.num ? ' ' + out.num : '')).trim();
		} else {
			out.short = place.replace(/\s*(\d+)$/, ' $1').trim();
		}
		if (!out.short) out.short = place.replace(/\s*(\d+)$/, ' $1').trim() || s;
		out.compact = out.short.replace(/\s+/g, '') || out.short;
		if (!out.short) out.short = place.replace(/\s+/g, ' ').trim() || s;
		parseCache[name] = out;
		return out;
	}
	function shortNode(n) {
		var p = parseNode(n);
		return p.short + (p.route ? ' · ' + p.route : '');
	}

	/* ---------- Latency bands ---------- */

	function heat(v) {
		if (v == null || v === '') return { k: 'none', cls: 'v-none', bar: '', tx: '' };
		var n = Number(v);
		if (!isFinite(n)) return { k: 'none', cls: 'v-none', bar: '', tx: '' };
		if (n <= 300) return { k: 'h4', cls: 'v-h4', bar: 'heat-h4', tx: 'tx-h4' };
		if (n <= 500) return { k: 'h3', cls: 'v-h3', bar: 'heat-h3', tx: 'tx-h3' };
		if (n <= 1000) return { k: 'h2', cls: 'v-h2', bar: 'heat-h2', tx: 'tx-h2' };
		if (n <= 2000) return { k: 'h1', cls: 'v-h1', bar: 'heat-h1', tx: 'tx-h1' };
		return { k: 'h0', cls: 'v-h0', bar: 'heat-h0', tx: 'tx-h0' };
	}
	function delayCls(delay) {
		if (delay == null) return 'idle';
		if (delay < 150) return 'ok';
		if (delay <= 300) return 'warn';
		return 'bad';
	}
	function dotCls(delay) {
		var c = delayCls(delay);
		return 'd-' + c;
	}
	function regionMsCls(best) {
		if (best == null) return '';
		if (best < 150) return 'ms-ok';
		if (best <= 300) return 'ms-warn';
		return 'ms-bad';
	}

	function errorText(code, extra) {
		var map = {
			clash_down: 'errClashDown', timeout: 'errTimeout', rate_limited: 'errRate', bad_node: 'errBadNode', bad_group: 'errBadGroup',
			readonly_group: 'errReadonly', blocked: 'errBlocked', busy: 'errBusy', upstream_error: 'errUpstream', denied: 'errDenied',
			network: 'errNetwork', bad_response: 'errUpstream', no_config: 'errClashDown', unavailable: 'autoUnavailable'
		};
		if (code === 'rate_limited') return t('errRate', { s: (extra && extra.retry_after) || 3 });
		return t(map[code] || 'errUnknown');
	}
	function offlineMessage(code) {
		var map = {
			clash_down: 'offlineDown', no_config: 'offlineNoCfg', timeout: 'offlineTimeout', upstream_error: 'offlineUpstream',
			bad_response: 'offlineUpstream', network: 'offlineNetwork', denied: 'offlineDenied'
		};
		return t(map[code] || 'offlineUpstream');
	}

	/* ---------- State ---------- */

	var S = {
		data: null, offline: null, loading: false, loaded: false, lastUpdate: 0, sig: '', epoch: 0,
		summaryQueued: false, summaryQueuedFresh: false, loadingFresh: false,
		active: null, groupInfo: null, regions: [], nodeIndex: {}, currentRegionKey: null,
		open: {}, _openedInit: false, regionFocus: null, drawer: false,
		switching: false, switchTarget: null, undo: null,
		testing: false, testingNode: null,
		serviceBusy: false, serviceTarget: null, serviceTimer: null,
		view: storeGet('view') === 'media' ? 'media' : 'earth',
		collapsed: overview && storeGet('collapsed') === '1',
		autoRotate: storeGet('autorotate') !== '0' && !REDUCED,
		ocs: null, ocsLoading: false, ocsTimer: null, ocsErr: 0,
		autoBusy: false, autoByUser: false, autoPct: 0, autoSeenBusy: false, autoStartAt: 0, autoPrevLastRun: 0, autoPrevNow: '',
		autoNotifiedKey: null, ocsKeyInit: false,
		schedBusy: false, schedKey: null,
		pendingSwitch: null,
		media: null, mediaLoading: false, mediaError: null, mediaLastTry: 0, mediaFetchedAt: 0, mediaQueued: false,
		matrixOpen: false, matrixScroll: 0,
		toastTimer: null, toastAction: null, menuOpen: false,
		marks: { fav: {}, block: {} }
	};
	var UI = {};
	var R = { scripts: {}, globe: null, globeDeps: null, globeStarting: false, globeError: null, regionsP: null, arriveTimer: null };

	function apiRequest(method, ep, body, timeoutMs) {
		var ctrl = null, timer = null;
		try {
			if (window.AbortController) {
				ctrl = new AbortController();
				timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, timeoutMs || 32000);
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
		var url = API_BASE + ep;
		if (method === 'GET') url += (ep.indexOf('?') >= 0 ? '&' : '?') + '_=' + Date.now();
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

/* ---------- Group data ---------- */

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
			for (var k in v) if (Object.prototype.hasOwnProperty.call(v, k) && v[k] && typeof v[k] === 'object') out.push(v[k]);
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
	function chooseActiveGroup() {
		var list = visibleGroups();
		if (!list.length) { S.active = null; return; }
		var saved = storeGet('group'), cand = null, i;
		if (saved) for (i = 0; i < list.length; i++) if (list[i].name === saved) { cand = list[i]; break; }
		if (!cand) for (i = 0; i < list.length; i++) if (list[i].selectable) { cand = list[i]; break; }
		if (!cand) cand = list[0];
		S.active = cand.name;
	}
	function isOnline() {
		return !!(S.data && S.data.ok === true && !S.offline);
	}
	function rawDelay(raw) {
		if (!raw) return null;
		if (typeof raw.delay === 'number' && raw.delay > 0) return Math.round(raw.delay);
		if (typeof raw.ods === 'number' && raw.ods > 0) return Math.round(raw.ods);
		return null;
	}
	function findRegion(key) {
		for (var i = 0; i < S.regions.length; i++) if (S.regions[i].key === key) return S.regions[i];
		return null;
	}
	function findNode(name) {
		return name && S.nodeIndex[name] ? S.nodeIndex[name] : null;
	}
	function applyMarks(m) {
		var out = { fav: {}, block: {} };
		if (m && typeof m === 'object') {
			(function (arr, dst) {
				if (!Array.isArray(arr)) return;
				arr.forEach(function (n) { if (typeof n === 'string' && n) dst[n] = 1; });
			})(m.fav, out.fav);
			(function (arr, dst) {
				if (!Array.isArray(arr)) return;
				arr.forEach(function (n) { if (typeof n === 'string' && n) dst[n] = 1; });
			})(m.block, out.block);
		}
		S.marks = out;
	}

	function rebuild() {
		S.regions = [];
		S.nodeIndex = Object.create(null);
		S.groupInfo = findGroup(S.active);
		S.currentRegionKey = null;
		if (!S.data || S.data.ok !== true) return;
		var g = S.groupInfo;
		if (!g) return;
		var groupNames = Object.create(null);
		visibleGroups().forEach(function (x) { groupNames[x.name] = 1; });
		asArray(S.data.groups).forEach(function (x) { if (x && x.name) groupNames[x.name] = 1; });
		var regMap = Object.create(null);
		(g.all || []).forEach(function (name, idx) {
			if (!name || groupNames[name]) return;
			if (Object.prototype.hasOwnProperty.call(S.nodeIndex, name)) return;
			var p = parseNode(name);
			if (p.info) return;
			var raw = (S.data.nodes && S.data.nodes[name]) || {};
			var node = {
				name: name, idx: idx, parsed: p, type: raw.type || '',
				alive: raw.alive !== false, delay: rawDelay(raw),
				block: !!S.marks.block[name], fav: !!S.marks.fav[name], current: false
			};
			S.nodeIndex[name] = node;
			var key = p.regionId || '__other';
			var bucket = regMap[key];
			if (!bucket) {
				bucket = regMap[key] = {
					key: key, region: p.region,
					name: p.region ? regionName(p.region) : t('other'),
					sub: p.region ? regionName(p.region, true) : t('otherSub'),
					lat: p.region ? p.region.lat : null, lon: p.region ? p.region.lon : null,
					nodes: []
				};
			}
			bucket.nodes.push(node);
		});
		if (typeof g.now === 'string' && g.now) {
			var cp = parseNode(g.now);
			if (cp.regionId) S.currentRegionKey = cp.regionId;
			if (S.nodeIndex[g.now]) S.nodeIndex[g.now].current = true;
		}
		S.regions = Object.keys(regMap).map(function (k) {
			var r = regMap[k];
			var best = null, avail = 0, blocked = 0;
			r.nodes.forEach(function (n) {
				if (n.block) { blocked++; return; }
				avail++;
				if (n.delay != null && (best == null || n.delay < best)) best = n.delay;
			});
			r.nodes.sort(function (a, b) {
				if (a.current !== b.current) return a.current ? -1 : 1;
				return a.idx - b.idx;
			});
			r.best = best; r.avail = avail; r.blocked = blocked; r.count = r.nodes.length;
			r.health = best == null ? 'idle' : (best < 150 ? 'ok' : (best <= 300 ? 'warn' : 'bad'));
			r.isCurrent = r.key === S.currentRegionKey;
			return r;
		});
		S.regions.sort(function (a, b) {
			if (a.key === '__other' && b.key !== '__other') return 1;
			if (b.key === '__other' && a.key !== '__other') return -1;
			if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
			if (b.count !== a.count) return b.count - a.count;
			return String(a.name).localeCompare(String(b.name), LANG === 'en' ? 'en' : 'zh-CN');
		});
		if (!S._openedInit && S.currentRegionKey && S.open[S.currentRegionKey] === undefined) S.open[S.currentRegionKey] = true;
		S._openedInit = true;
		if (S.regionFocus && !findRegion(S.regionFocus)) S.regionFocus = null;
	}

	function earthStats() {
		var avail = 0, blocked = 0, regions = 0, nodes = 0;
		S.regions.forEach(function (r) {
			avail += r.avail; blocked += r.blocked; nodes += r.count;
			if (r.key !== '__other' && r.avail > 0) regions++;
		});
		return { avail: avail, blocked: blocked, regions: regions, nodes: nodes };
	}

	function currentInfo() {
		var g = S.groupInfo;
		if (!g) return null;
		var now = typeof g.now === 'string' ? g.now : '';
		var p = now ? parseNode(now) : null;
		var node = now && S.nodeIndex[now] ? S.nodeIndex[now] : null;
		var raw = now && S.data && S.data.nodes ? S.data.nodes[now] : null;
		var delay = node ? node.delay : rawDelay(raw);
		var label = p ? (p.info ? now : p.short) : (now || '—');
		var type = node ? node.type : (raw && raw.type ? raw.type : '');
		return { group: g, raw: now, parsed: p, node: node, label: label, delay: delay, type: type };
	}

	/* ---------- Network: summary / service ---------- */

	function handleSummary(json) {
		if (json && json.ok === true) {
			S.offline = null;
			S.loaded = true;
			S.lastUpdate = (typeof json.ts === 'number' && json.ts > 0) ? json.ts : Math.floor(Date.now() / 1000);
			applyMarks(json.marks);
			var sig = '';
			try { sig = JSON.stringify(json); } catch (e) {}
			if (sig !== S.sig) {
				S.data = json;
				S.sig = sig;
				if (!findGroup(S.active)) chooseActiveGroup();
				rebuild();
			} else if (S.data) {
				S.data.ts = json.ts;
				S.data.mode = json.mode;
				S.data.running = json.running;
			}
		} else {
			S.offline = (json && json.error) || 'upstream_error';
			S.data = null;
			S.sig = '';
			S.loaded = true;
			S.lastUpdate = 0;
			S.regionFocus = null;
			rebuild();
		}
	}

	function fetchSummary(fresh) {
		fresh = !!fresh;
		if (S.loading) {
			S.summaryQueued = true;
			if (fresh) S.summaryQueuedFresh = true;
			return;
		}
		var epoch = S.epoch || 0;
		S.loading = true;
		S.loadingFresh = fresh;
		if (!S.loaded) renderHeader();
		apiRequest('GET', fresh ? 'openclash?fresh=1' : 'openclash').then(function (json) {
			S.loading = false;
			S.loadingFresh = false;
			if (epoch === (S.epoch || 0)) handleSummary(json);
			else { S.summaryQueued = true; S.summaryQueuedFresh = true; }
			serviceSettle(json);
			if (S.summaryQueued) {
				var f = S.summaryQueuedFresh;
				S.summaryQueued = false;
				S.summaryQueuedFresh = false;
				fetchSummary(f);
			} else {
				refreshUI();
			}
		});
	}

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
			showToast(was === 'start' ? t('svcStartOk') : t('svcStopOk'));
			if (was === 'start') {
				setTimeout(function () {
					fetchMedia(true);
					fetchOcs();
				}, 900);
			}
		}
	}

	function doServiceToggle() {
		if (S.serviceBusy) return;
		if (!S.loaded && S.loading) return;
		var op = isOnline() ? 'stop' : 'start';
		S.serviceBusy = true;
		S.serviceTarget = op;
		renderHeader();
		apiRequest('POST', 'openclash-service', { op: op }).then(function (res) {
			if (!res || res.ok !== true) {
				S.serviceBusy = false;
				S.serviceTarget = null;
				renderHeader();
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
					showToast(was === 'start' ? t('svcStartFail') : t('svcStopFail'), { error: true });
					refreshUI();
				}
			}, 1500);
		});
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
		}
		return count;
	}

	/* ---------- Toast ---------- */

	function hideToast() {
		if (S.toastTimer) {
			clearTimeout(S.toastTimer);
			S.toastTimer = null;
		}
		if (!UI.toast) return;
		UI.toast.classList.remove('oce-show');
		UI.toastBtn.hidden = true;
		S.toastAction = null;
	}

	function showToast(msg, opts) {
		if (!UI.toast) return;
		if (S.toastTimer) {
			clearTimeout(S.toastTimer);
			S.toastTimer = null;
		}
		opts = opts || {};
		UI.toastMsg.textContent = msg;
		UI.toast.classList.toggle('oce-toast-error', !!opts.error);
		var undoFn = typeof opts.undo === 'function' ? opts.undo : null;
		S.toastAction = undoFn;
		UI.toastBtn.hidden = !undoFn;
		UI.toastBtn.disabled = false;
		UI.toastBtn.textContent = t('undo');
		UI.toast.classList.add('oce-show');
		var dur = typeof opts.duration === 'number' ? opts.duration : (undoFn ? 5000 : 4000);
		S.toastTimer = setTimeout(hideToast, dur);
	}

/* ---------- Globe integration ---------- */

	function syncGlobe() {
		if (!R.globe) return;
		var markers = [];
		if (isOnline()) {
			S.regions.forEach(function (r) {
				if (r.key === '__other' || r.lat == null || r.lon == null) return;
				markers.push({
					key: r.key, name: r.name, sub: r.sub, lat: r.lat, lon: r.lon,
					count: r.count, health: r.health, isCurrent: !!r.isCurrent, best: r.best
				});
			});
		}
		var focusKey = (S.drawer && S.regionFocus) ? S.regionFocus : null;
		var testKey = null;
		if (S.testingNode && S.nodeIndex[S.testingNode] && S.nodeIndex[S.testingNode].parsed.region) {
			testKey = S.nodeIndex[S.testingNode].parsed.region.id;
		}
		var scanning = !!S.autoBusy || !!S.testing;
		var o = S.ocs || {};
		R.globe.setRegions(markers, {
			currentKey: isOnline() ? S.currentRegionKey : null,
			focusKey: focusKey,
			scanning: scanning,
			scanMode: S.autoBusy ? 'auto' : (S.testing ? 'group' : ''),
			scanPhase: S.autoBusy ? String(o.phase || '') : (S.testing ? 'testing' : ''),
			scanPct: S.autoBusy ? (Number(S.autoPct) || Number(o.pct) || 0) : null,
			testKey: testKey
		});
		R.globe.setActive(!S.collapsed && S.view === 'earth' && !document.hidden);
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
			if (!UI.wrap || !UI.canvas) throw new Error('globe dom');
			R.globe = window.OCE_Globe.create(UI.wrap, UI.canvas, {
				world: world,
				t: t,
				isDark: function () { return document.documentElement.getAttribute('data-darkmode') === 'true'; },
				reducedMotion: REDUCED,
				onRegionClick: function (key) { focusRegionFromGlobe(key); }
			});
			R.globeStarting = false;
			S.globeReady = true;
			if (UI.globeLoading) UI.globeLoading.classList.add('oce-hide');
			if (UI.globeFallback) UI.globeFallback.hidden = true;
			R.globe.setAutoRotate(S.autoRotate);
			syncGlobe();
		}).catch(function (err) {
			R.globeStarting = false;
			S.globeError = err || true;
			if (UI.globeLoading) UI.globeLoading.classList.add('oce-hide');
			if (UI.globeFallback) UI.globeFallback.hidden = false;
			try { if (window.console && console.warn) console.warn('carbon10086 openclash earth: globe fallback', err && err.message ? err.message : err); } catch (e) {}
		});
	}

	function ensureGlobe() {
		if (R.globe) { syncGlobe(); return; }
		if (S.view === 'earth' && !S.collapsed) initGlobe();
	}

	/* ---------- Card skeleton / UI refs ---------- */

	function buildCard() {
		var card = document.createElement('section');
		card.className = 'oc-earth' + (overview ? ' oce-earth-oc' : '');
		card.id = 'oc-earth';
		card.innerHTML =
			'<div class="oce-head">' +
				'<span class="oce-mark">' + icon('globe', 20) + '</span>' +
				'<span class="oce-title" data-oce="title"></span>' +
				'<button type="button" class="oce-conn" data-oce="conn" data-act="conn"><i></i><span class="ct"></span></button>' +
				'<span class="spacer"></span>' +
				'<div class="oce-head-actions">' +
					'<span class="oce-oc-switch"><span class="oce-oc-label">OpenClash</span>' +
						'<button type="button" class="oce-toggle" data-oce="toggle" data-act="svc" role="switch" aria-checked="false" aria-label="' + esc(t('svcAria')) + '"><i></i></button>' +
					'</span>' +
					'<button type="button" class="oce-btn oce-btn-primary" data-oce="autoBtn" data-act="autotest"></button>' +
					'<button type="button" class="oce-icon-btn" data-oce="moreBtn" data-act="more" aria-haspopup="true" aria-expanded="false" aria-label="' + esc(t('moreAria')) + '" title="' + esc(t('moreAria')) + '">' + icon('more', 17) + '</button>' +
				'</div>' +
				'<div class="oce-menu" data-oce="menu" hidden></div>' +
			'</div>' +
			'<div class="oce-banner" data-oce="banner" hidden></div>' +
			'<div class="oce-tabsrow">' +
				'<div class="oce-tabs" role="tablist">' +
					'<button type="button" class="oce-tab" data-oce="tabEarth" data-act="tab" data-view="earth" role="tab">' + icon('globe', 14) + esc(t('earthTitle')) + '</button>' +
					'<button type="button" class="oce-tab" data-oce="tabMedia" data-act="tab" data-view="media" role="tab">' + icon('activity', 14) + esc(t('mediaTitle')) + '<span class="cnt" data-oce="tabCnt"></span></button>' +
				'</div>' +
			'</div>' +
			'<div class="oce-tierrow" data-oce="tier">' +
				'<div class="oce-groups" data-oce="groups"></div>' +
				'<span class="oce-updated" data-oce="updated"></span>' +
			'</div>' +
			'<div class="oce-stage" data-oce="earthView">' +
				'<div class="oce-globe-wrap" data-oce="globeWrap">' +
					'<canvas class="oce-globe" data-oce="canvas"></canvas>' +
					'<div class="oce-zoom">' +
						'<button type="button" data-act="zoomIn" aria-label="' + esc(t('zoomIn')) + '" title="' + esc(t('zoomIn')) + '">+</button>' +
						'<button type="button" data-act="zoomOut" aria-label="' + esc(t('zoomOut')) + '" title="' + esc(t('zoomOut')) + '">−</button>' +
						'<button type="button" data-act="zoomReset" aria-label="' + esc(t('resetView')) + '" title="' + esc(t('resetView')) + '">◎</button>' +
					'</div>' +
					'<div class="oce-globe-hint">' + esc(t('globeHint')) + '</div>' +
					'<div class="oce-globe-loading" data-oce="globeLoading"><span class="oce-spinner"></span><span>' + esc(t('globeLoading')) + '</span></div>' +
					'<div class="oce-globe-fallback" data-oce="globeFallback" hidden><span>' + esc(t('globeFallback')) + '</span></div>' +
				'</div>' +
				'<div class="oce-rail" data-oce="rail"></div>' +
				'<div class="scrim" data-oce="scrim" data-act="closeDrawer" hidden></div>' +
				'<aside class="oce-drawer" data-oce="drawer" role="dialog" aria-label="' + esc(t('drawerTitle')) + '" hidden>' +
					'<div class="oce-drawer-head">' +
						'<h4>' + esc(t('drawerTitle')) + '</h4>' +
						'<span class="cnt" data-oce="drawerCnt"></span>' +
						'<button type="button" class="oce-icon-btn sm" data-act="closeDrawer" aria-label="' + esc(t('close')) + '">' + icon('x', 14) + '</button>' +
					'</div>' +
					'<div class="oce-drawer-body" data-oce="drawerBody"></div>' +
					'<div class="oce-drawer-foot">' + esc(t('drawerFoot')) + '</div>' +
				'</aside>' +
			'</div>' +
			'<div class="oce-media" data-oce="mediaView" hidden></div>' +
			'<div class="oce-toast" data-oce="toast" role="status" aria-live="polite">' +
				'<span class="oce-toast-msg" data-oce="toastMsg"></span>' +
				'<button type="button" class="oce-toast-btn" data-oce="toastBtn" data-act="toastBtn" hidden></button>' +
			'</div>';
		return card;
	}

	function cacheUI(card) {
		var q = function (sel) { return card.querySelector(sel); };
		UI.card = card;
		UI.title = q('[data-oce="title"]');
		UI.conn = q('[data-oce="conn"]');
		UI.connText = q('[data-oce="conn"] .ct');
		UI.toggle = q('[data-oce="toggle"]');
		UI.autoBtn = q('[data-oce="autoBtn"]');
		UI.moreBtn = q('[data-oce="moreBtn"]');
		UI.menu = q('[data-oce="menu"]');
		UI.banner = q('[data-oce="banner"]');
		UI.tabEarth = q('[data-oce="tabEarth"]');
		UI.tabMedia = q('[data-oce="tabMedia"]');
		UI.tabCnt = q('[data-oce="tabCnt"]');
		UI.tier = q('[data-oce="tier"]');
		UI.groups = q('[data-oce="groups"]');
		UI.updated = q('[data-oce="updated"]');
		UI.earthView = q('[data-oce="earthView"]');
		UI.wrap = q('[data-oce="globeWrap"]');
		UI.canvas = q('[data-oce="canvas"]');
		UI.globeLoading = q('[data-oce="globeLoading"]');
		UI.globeFallback = q('[data-oce="globeFallback"]');
		UI.rail = q('[data-oce="rail"]');
		UI.scrim = q('[data-oce="scrim"]');
		UI.drawer = q('[data-oce="drawer"]');
		UI.drawerCnt = q('[data-oce="drawerCnt"]');
		UI.drawerBody = q('[data-oce="drawerBody"]');
		UI.mediaView = q('[data-oce="mediaView"]');
		UI.toast = q('[data-oce="toast"]');
		UI.toastMsg = q('[data-oce="toastMsg"]');
		UI.toastBtn = q('[data-oce="toastBtn"]');
		UI.matrixRoot = null;
		UI.matrixSheet = null;
		UI.matrixScroll = null;
	}

/* ---------- Header / tabs / tier / rail ---------- */

	function nodeShort(name) {
		if (!name) return '—';
		var p = parseNode(name);
		return p.info ? String(name) : (p.short || String(name));
	}

	function mediaSiteCount() {
		var d = S.media;
		if (d && d.ok === true && Array.isArray(d.sites) && d.sites.length) return d.sites.length;
		return 6;
	}

	function connState() {
		var online = isOnline();
		var cur = online ? currentInfo() : null;
		var cls = 'oce-conn', text = '', title = '';
		if (S.serviceBusy) {
			cls += ' oce-conn-busy';
			text = S.serviceTarget === 'stop' ? t('serviceStopping') : t('connecting');
			title = text;
		} else if (online) {
			text = t('connected') + (cur && cur.raw ? ' · ' + cur.label : '');
			title = t('connected') + (cur && cur.raw ? ' · ' + cur.raw : '');
		} else {
			cls += ' oce-conn-off';
			text = t('disconnected');
			title = t('disconnected');
		}
		return { online: online, cur: cur, cls: cls, text: text, title: title };
	}

	function renderMenu() {
		if (!UI.menu) return;
		var html = '';
		if (!isSub) {
			html += '<button type="button" class="oce-menu-item" data-act="collapse">' +
				icon(S.collapsed ? 'chevron-down' : 'chevron-up', 15) +
				'<span>' + esc(t(S.collapsed ? 'expand' : 'collapse')) + '</span></button>' +
				'<div class="oce-menu-sep"></div>';
		}
		var so = schedIsOn(), sLock = S.schedBusy || !S.ocs;
		html += '<button type="button" class="oce-menu-item oce-menu-sched' + (so ? ' oce-on' : '') + '" data-act="schedAuto" role="menuitemcheckbox" aria-checked="' + (so ? 'true' : 'false') + '"' + (sLock ? ' aria-disabled="true"' : '') + ' title="' + esc(schedSubText()) + '">' +
			icon('clock', 15) +
			'<span class="oce-menu-sched-t"><b>' + esc(t('schedTitle')) + '</b><small>' + esc(schedStateText()) + '</small></span>' +
			'<span class="oce-mini-switch' + (so ? ' oce-on' : '') + (S.schedBusy ? ' oce-busy' : '') + '"><i></i></span></button>';
		var rot = !!S.autoRotate && !REDUCED;
		html += '<button type="button" class="oce-menu-item oce-menu-sched oce-menu-autorotate' + (rot ? ' oce-on' : '') + '" data-act="autorotate" role="menuitemcheckbox" aria-checked="' + (rot ? 'true' : 'false') + '"' + (REDUCED ? ' aria-disabled="true"' : '') + ' title="' + esc(t('autoRotateAria')) + '">' +
			icon('globe', 15) +
			'<span class="oce-menu-sched-t"><b>' + esc(t('autoRotateTitle')) + '</b><small>' + esc(t(rot ? 'autoRotateOn' : 'autoRotateOff')) + '</small></span>' +
			'<span class="oce-mini-switch' + (rot ? ' oce-on' : '') + '"><i></i></span></button>' +
			'<div class="oce-menu-sep"></div>';
		html += '<button type="button" class="oce-menu-item" data-act="refreshState">' +
			icon('refresh', 15) + '<span>' + esc(t('refreshState')) + '</span></button>';
		UI.menu.innerHTML = html;
		UI.menu.hidden = !S.menuOpen;
		if (UI.moreBtn) UI.moreBtn.setAttribute('aria-expanded', S.menuOpen ? 'true' : 'false');
	}

	function renderHeader() {
		if (!UI.card) return;
		var cs = connState();
		UI.title.textContent = S.view === 'media' ? t('mediaTitle') : t('earthTitle');
		UI.conn.className = 'oce-conn' + (cs.cls.indexOf('off') >= 0 ? ' oce-conn-off' : '') + (cs.cls.indexOf('busy') >= 0 ? ' oce-conn-busy' : '');
		UI.connText.textContent = cs.text;
		UI.conn.title = cs.title;
		var canFocus = !!(cs.cur && cs.cur.parsed && cs.cur.parsed.region);
		UI.conn.disabled = !canFocus;
		UI.toggle.classList.toggle('oce-on', cs.online);
		UI.toggle.classList.toggle('oce-busy', !!S.serviceBusy);
		UI.toggle.disabled = !!S.serviceBusy || (!S.loaded && S.loading);
		UI.toggle.setAttribute('aria-checked', cs.online ? 'true' : 'false');
		if (S.autoBusy) {
			var pct = clamp(Math.round(Number(S.autoPct) || 0), 0, 100);
			UI.autoBtn.className = 'oce-btn oce-btn-primary oce-btn-busy';
			UI.autoBtn.setAttribute('aria-disabled', 'true');
			UI.autoBtn.innerHTML = icon('loader', 15, 'ic-spin') + esc(t('autoTesting')) +
				'<span class="pct">' + pct + '%</span>';
		} else {
			UI.autoBtn.className = 'oce-btn oce-btn-primary';
			UI.autoBtn.removeAttribute('aria-disabled');
			UI.autoBtn.innerHTML = icon('bolt', 14) + esc(t('autoTest'));
		}
		if (S.ocs) UI.autoBtn.title = schedIsOn() ? t('autoBtnTitleOn', { n: schedInterval() }) : t('autoBtnTitleOff');
		else UI.autoBtn.removeAttribute('title');
		UI.card.classList.toggle('oce-collapsed', !!S.collapsed && !isSub);
	}

	function renderBanner() {
		if (!UI.banner) return;
		if (!S.loaded || !S.offline) {
			UI.banner.hidden = true;
			UI.banner.innerHTML = '';
			return;
		}
		var warn = /^(clash_down|no_config)$/.test(S.offline);
		UI.banner.className = 'oce-banner ' + (warn ? 'oce-banner-warn' : 'oce-banner-bad');
		UI.banner.innerHTML = icon(warn ? 'activity' : 'ban', 16) +
			'<span>' + esc(offlineMessage(S.offline)) + '</span>' +
			'<button type="button" class="oce-banner-retry" data-act="retry">' + esc(t('retry')) + '</button>';
		UI.banner.hidden = false;
	}

	function renderTabs() {
		if (!UI.tabEarth) return;
		var earth = S.view !== 'media';
		UI.tabEarth.classList.toggle('oce-on', earth);
		UI.tabMedia.classList.toggle('oce-on', !earth);
		UI.tabEarth.setAttribute('aria-selected', earth ? 'true' : 'false');
		UI.tabMedia.setAttribute('aria-selected', earth ? 'false' : 'true');
		var cnt = mediaSiteCount();
		UI.tabCnt.textContent = String(cnt);
		UI.tabCnt.hidden = !cnt;
	}

	function renderTier() {
		if (!UI.groups) return;
		var groups = visibleGroups();
		UI.groups.innerHTML = groups.map(function (g) {
			var on = g.name === S.active;
			return '<button type="button" class="oce-chip' + (on ? ' oce-on' : '') + '" data-act="group" data-group="' + esc(g.name) + '">' +
				esc(g.name) + (on ? '<span class="x">×</span>' : '') + '</button>';
		}).join('');
		var stamp = '';
		if (S.lastUpdate) stamp = t('updatedAt', { t: timeStr(S.lastUpdate) });
		else if (S.loading || (!S.loaded && !S.offline)) stamp = t('updatedLoading');
		else stamp = t('updatedNever');
		UI.updated.textContent = stamp;
	}

	function lastAutoText() {
		var o = S.ocs || {};
		if (!o.last_run) return '';
		var cur = currentInfo();
		var name = o.status_now ? nodeShort(o.status_now) : (cur && cur.raw ? cur.label : '—');
		var dur = (typeof o.duration === 'number' && o.duration >= 0) ? o.duration : '–';
		if (o.switched && o.status_now) return t('lastAutoSwitch', { name: name, s: dur });
		return t('lastAutoKeep', { name: name, s: dur });
	}

	function schedIsOn() { return !!(S.ocs && S.ocs.enabled); }
	function schedInterval() {
		var n = Number(S.ocs && S.ocs.interval);
		return (n >= 1 && n <= 1440) ? Math.round(n) : 30;
	}
	function schedStateText() {
		if (!S.ocs) return t('schedLoading');
		return schedIsOn() ? t('schedOn', { n: schedInterval() }) : t('schedOff');
	}
	function schedSubText() {
		var g = S.ocs && S.ocs.group;
		return t('schedSync') + (g ? ' · ' + t('schedTarget', { g: g }) : '');
	}

	function renderRail() {
		if (!UI.rail) return;
		var online = isOnline();
		var cur = online ? currentInfo() : null;
		var g = S.groupInfo;
		var st = earthStats();
		var cs = connState();
		var p = cur && cur.parsed && !cur.parsed.info ? cur.parsed : null;
		var delay = cur ? cur.delay : null;
		var meta = '<b class="delay ' + delayCls(delay) + '">' + (delay != null ? delay + ' ms' : '–') + '</b>';
		if (p) {
			if (p.route) meta += '<span class="tag blue">' + esc(p.route) + '</span>';
			if (p.cat) meta += '<span class="tag">' + esc(p.cat) + '</span>';
			if (p.rate) meta += '<span class="tag">' + esc(p.rate) + '</span>';
		}
		var lockedTest = !!S.autoBusy || !!S.testing || !!S.switching || !online;
		var testCls = 'btn-wide ghost' + (lockedTest ? ' oce-btn-lock' : '');
		var testIcon = S.testing ? 'loader' : ((S.autoBusy || !online || S.switching) ? 'lock' : 'activity');
		var testIconCls = S.testing ? 'ic-spin' : '';
		var testLabel = S.testing ? t('testing') : t('testLatency');
		var canFocus = !!(cur && cur.parsed && cur.parsed.region);
		var h = '<div class="oce-card" data-oce="currentCard">' +
			'<div class="rail-label">' + esc(t('current')) + '<button type="button" class="' + cs.cls + '" data-act="conn"' + (canFocus ? '' : ' disabled') + '><i></i>' + esc(cs.text) + '</button></div>' +
			'<div class="rail-name">' + esc(cur ? cur.label : '—') + '</div>' +
			'<div class="rail-meta">' + meta + '</div>' +
			'<div class="rail-actions">' +
				'<button type="button" class="btn-wide primary" data-act="openDrawer">' + icon('list', 15) +
					'<span>' + esc(t('nodeListBtn', { n: S.regions.length })) + '</span>' + icon('chevron-right', 14) + '</button>' +
				'<button type="button" class="' + testCls + '" data-act="testAll"' + (lockedTest ? ' aria-disabled="true"' : '') + '>' +
					icon(testIcon, 14, testIconCls) + '<span>' + esc(testLabel) + '</span></button>' +
			'</div>' +
			(S.autoBusy ? '<div class="rail-lock">' + icon('lock', 12) + '<span>' + esc(t('lockedNote')) + '</span></div>' : '') +
			(g && !g.selectable ? '<div class="rail-ro">' + esc(t('roNote')) + '</div>' : '') +
		'</div>';
		h += '<div class="oce-card oce-card-stats"><div class="statgrid">' +
			'<div class="stat"><div class="k">' + esc(t('availNodes')) + '</div><div class="v">' + st.avail + '</div></div>' +
			'<div class="stat"><div class="k">' + esc(t('blockedLabel')) + '</div><div class="v bad">' + st.blocked + '</div></div>' +
			'<div class="stat"><div class="k">' + esc(t('regionsStat')) + '</div><div class="v">' + st.regions + '</div></div>' +
			'<div class="stat"><div class="k">' + esc(t('serviceProbe')) + '</div><div class="v">' + mediaSiteCount() +
				'<small>' + esc(t('unitItem')) + '</small></div></div>' +
		'</div></div>';
		var o = S.ocs || {};
		var autoHtml;
		if (o.last_run) {
			autoHtml = '<b>' + esc(t('lastAuto')) + '</b> · ' + esc(timeStr(o.last_run)) + '<br>' + esc(lastAutoText());
		} else {
			autoHtml = '<b>' + esc(t('lastAuto')) + '</b><br>' + esc(t('lastAutoNone'));
		}
		var so = schedIsOn(), sLock = S.schedBusy || !S.ocs;
		var schedHtml = '<div class="rail-sched' + (so ? ' oce-on' : '') + '" data-oce="schedRow">' +
			'<button type="button" class="oce-mini-switch' + (so ? ' oce-on' : '') + (S.schedBusy ? ' oce-busy' : '') + '" data-act="schedAuto" role="switch" aria-checked="' + (so ? 'true' : 'false') + '" aria-label="' + esc(t('schedAria')) + '"' + (sLock ? ' aria-disabled="true"' : '') + '><i></i></button>' +
			'<div class="rail-sched-body"><div class="rail-sched-line"><b>' + esc(t('schedTitle')) + '</b><span class="st">' + esc(schedStateText()) + '</span></div>' +
			'<div class="rail-sched-sub">' + esc(schedSubText()) + '</div></div></div>';
		h += '<div class="oce-card"><div class="rail-mini">' + autoHtml + '</div>' + schedHtml + '</div>';
		UI.rail.innerHTML = h;
	}

/* ---------- Drawer (node list) ---------- */

	function syncDrawerVisibility() {
		if (!UI.drawer) return;
		UI.scrim.hidden = !S.drawer;
		UI.drawer.hidden = !S.drawer;
	}

	function currentBlockHtml() {
		var cur = isOnline() ? currentInfo() : null;
		var g = S.groupInfo;
		var st = earthStats();
		var cs = connState();
		var p = cur && cur.parsed && !cur.parsed.info ? cur.parsed : null;
		var label = cur ? cur.label : '—';
		var small = '';
		if (p) {
			var bits = [];
			if (p.prefix) bits.push(p.prefix);
			if (p.route) bits.push(p.route);
			small = bits.join(' · ');
		}
		var delay = cur ? cur.delay : null;
		var meta = '<b class="' + delayCls(delay) + '">' + (delay != null ? delay + ' ms' : '–') + '</b>';
		if (p) {
			if (p.route) meta += '<span class="sep">·</span><span class="tag blue">' + esc(p.route) + '</span>';
			if (p.cat) meta += '<span class="tag">' + esc(p.cat) + '</span>';
			if (p.rate) meta += '<span class="tag">' + esc(p.rate) + '</span>';
		}
		meta += '<span class="sep">·</span><span>' + esc(t('availWord')) + ' ' + st.avail + ' · ' +
			esc(t('blockedLabel')) + ' ' + st.blocked + '</span>';
		var canFocus = !!(cur && cur.parsed && cur.parsed.region);
		var h = '<div class="oce-current">' +
			'<div class="oce-current-top"><button type="button" class="' + cs.cls + '" data-act="conn"' + (canFocus ? '' : ' disabled') + '><i></i>' + esc(cs.text) + '</button>' +
				'<span class="grp">' + esc(g ? g.name : '—') + '</span></div>' +
			'<div class="oce-current-name"><span>' + esc(label) + '</span>' + (small ? '<small>' + esc(small) + '</small>' : '') + '</div>' +
			'<div class="oce-current-meta">' + meta + '</div>' +
			(g && !g.selectable ? '<div class="oce-current-ro">' + esc(t('roNote')) + '</div>' : '') +
		'</div>';
		return h;
	}

	function nodeRowHtml(n) {
		var p = n.parsed;
		var isTesting = S.testingNode === n.name || (S.switching && S.switchTarget === n.name);
		var locked = !!S.autoBusy || !!S.switching || !!S.testing;
		var clickable = !n.block && !n.current;
		var cls = 'oce-node' + (clickable ? ' oce-clickable' : '') + (n.current ? ' is-current' : '') +
			(n.block ? ' is-blocked' : '') + (isTesting ? ' oce-testing-row' : '');
		var dot = n.block ? 'd-idle' : (n.current ? 'd-ok' : dotCls(n.delay));
		var tags = '';
		if (!p.info) {
			if (p.route) tags += '<span class="tag">' + esc(p.route) + '</span>';
			if (p.cat) tags += '<span class="tag">' + esc(p.cat) + '</span>';
			if (p.rate) tags += '<span class="tag">' + esc(p.rate) + '</span>';
		}
		var dcls = delayCls(n.delay);
		var dtext = n.delay != null ? n.delay + ' ms' : '–';
		var end = '';
		if (n.block) {
			end = '<span class="end"><span class="tag red">' + icon('ban', 11) + ' ' + esc(t('blockedTag')) + '</span></span>';
		} else if (n.current) {
			end = '<span class="end"><span class="delay ' + dcls + '">' + esc(dtext) + '</span>' +
				'<span class="tag green">' + icon('check', 11) + ' ' + esc(t('currentTag')) + '</span></span>';
		} else {
			var lockCls = locked ? ' oce-locked' : '';
			end = '<span class="end">' +
				(n.fav ? '<span class="fav-ico" title="' + esc(t('favTitle')) + '">' + icon('star', 13) + '</span>' : '') +
				'<span class="delay ' + dcls + '">' + esc(dtext) + '</span>' +
				'<button type="button" class="oce-icon-btn sm' + lockCls + '" data-act="rowSwitch" data-node="' + esc(n.name) + '" title="' + esc(t('switchNode')) + '" aria-label="' + esc(t('switchNode')) + '">' + icon('swap', 13) + '</button>' +
				'<button type="button" class="oce-icon-btn sm' + lockCls + '" data-act="rowTest" data-node="' + esc(n.name) + '" title="' + esc(t('testNode')) + '" aria-label="' + esc(t('testNode')) + '">' + icon('activity', 13) + '</button>' +
			'</span>';
		}
		var attrs = ' data-act="node" data-node="' + esc(n.name) + '"';
		if (clickable) attrs += ' role="button" tabindex="0"';
		return '<div class="' + cls + '"' + attrs + '>' +
			'<span class="oce-dot ' + dot + '"></span>' +
			'<span class="nm">' + esc(p.info ? n.name : p.short) + '</span>' +
			(tags ? '<span class="tags">' + tags + '</span>' : '') +
			end + '</div>';
	}

	function regionHtml(r) {
		var open = !!S.open[r.key];
		var focus = S.regionFocus === r.key;
		var head = '<button type="button" class="oce-region-head" data-act="regionToggle" data-region="' + esc(r.key) + '">' +
			'<span class="oce-region-chevron">' + icon('chevron-right', 14) + '</span>' +
			'<span class="oce-region-name">' + esc(r.name) + '</span>' +
			(r.sub ? '<span class="en">' + esc(r.sub) + '</span>' : '') +
			(r.isCurrent ? '<span class="cur">' + esc(t('connectedTag')) + '</span>' : '') +
			'<span class="metrics">' +
				(r.best != null ? '<span class="' + regionMsCls(r.best) + '">' + r.best + ' ms</span>' : '<span>–</span>') +
				'<span>' + r.count + '</span>' +
			'</span>' +
		'</button>';
		var body = '';
		if (open) body = '<div class="oce-region-body">' + r.nodes.map(nodeRowHtml).join('') + '</div>';
		return '<div class="oce-region' + (open ? ' oce-open' : '') + (focus ? ' oce-region-focus' : '') +
			'" data-region="' + esc(r.key) + '">' + head + body + '</div>';
	}

	function listHtml() {
		if (!S.regions.length) {
			var msg, sub = '';
			if (!S.loaded && S.loading) { msg = t('nodeLoading'); sub = t('loading'); }
			else if (S.offline) { msg = offlineMessage(S.offline); }
			else { msg = t('noNodes'); }
			return '<div class="oce-list"><div class="oce-empty">' + esc(msg) +
				(sub ? '<small>' + esc(sub) + '</small>' : '') + '</div></div>';
		}
		return '<div class="oce-list">' + S.regions.map(regionHtml).join('') + '</div>';
	}

	function ensureListVisible(elm, container, preferTop) {
		requestAnimationFrame(function () {
			if (!elm || !container) return;
			var lr = container.getBoundingClientRect();
			var er = elm.getBoundingClientRect();
			if (!lr.height || !er.height) return;
			if (preferTop) {
				container.scrollTop += (er.top - lr.top) - 6;
			} else if (er.bottom > lr.bottom) {
				container.scrollTop += er.bottom - lr.bottom + 8;
			} else if (er.top < lr.top) {
				container.scrollTop += er.top - lr.top - 8;
			}
		});
	}

	function findRegionElIn(root, key) {
		if (!root) return null;
		var els = root.querySelectorAll('.oce-region[data-region]');
		for (var i = 0; i < els.length; i++) {
			if (els[i].getAttribute('data-region') === key) return els[i];
		}
		return null;
	}

	function renderDrawer() {
		syncDrawerVisibility();
		if (!UI.drawer || !S.drawer) return;
		UI.drawerCnt.textContent = t('regionsCount', { n: S.regions.length });
		var oldList = UI.drawerBody.querySelector('.oce-list');
		var scroll = oldList ? oldList.scrollTop : 0;
		UI.drawerBody.innerHTML = currentBlockHtml() + listHtml();
		var list = UI.drawerBody.querySelector('.oce-list');
		if (!list) return;
		list.scrollTop = scroll;
		if (S.drawerFocusPending) {
			S.drawerFocusPending = false;
			var key = S.regionFocus || S.currentRegionKey;
			var el = key ? findRegionElIn(list, key) : null;
			if (el) ensureListVisible(el, list, true);
			else list.scrollTop = 0;
		}
	}

	function openDrawer(focusKey) {
		if (S.view !== 'earth' || S.collapsed) return;
		S.drawer = true;
		if (focusKey) {
			S.regionFocus = focusKey;
			S.open[focusKey] = true;
			S.drawerFocusPending = true;
		} else {
			var anyOpen = false;
			Object.keys(S.open).forEach(function (k) { if (S.open[k]) anyOpen = true; });
			var key = S.currentRegionKey || (S.regions[0] ? S.regions[0].key : null);
			if (!anyOpen && key) S.open[key] = true;
			if (!S.regionFocus && key) S.regionFocus = key;
			S.drawerFocusPending = true;
		}
		renderDrawer();
		syncGlobe();
	}

	function closeDrawer(keepFocus) {
		S.drawer = false;
		S.drawerFocusPending = false;
		if (!keepFocus) S.regionFocus = null;
		syncDrawerVisibility();
		syncGlobe();
	}

	function onRegionToggle(key) {
		var r = findRegion(key);
		if (!r) return;
		var was = !!S.open[key];
		S.open[key] = !was;
		if (!S.open[key] && S.regionFocus === key) S.regionFocus = null;
		if (S.open[key]) {
			S.regionFocus = key;
			if (r.lat != null && r.lon != null && R.globe && !S.collapsed && S.view === 'earth') {
				var z = R.globe.getZoom ? R.globe.getZoom() : 1;
				R.globe.focus(r.lat, r.lon, Math.max(1.7, z));
			}
		}
		renderDrawer();
		syncGlobe();
	}

	function focusRegionFromGlobe(key) {
		var reg = findRegion(key);
		if (!reg || reg.key === '__other') return;
		S.regionFocus = key;
		S.open[key] = true;
		S.drawer = true;
		S.drawerFocusPending = true;
		renderDrawer();
		if (reg.lat != null && reg.lon != null && R.globe && !S.collapsed) {
			var z = R.globe.getZoom ? R.globe.getZoom() : 1;
			R.globe.focus(reg.lat, reg.lon, Math.max(1.9, Math.min(z, 2.6)));
		}
		syncGlobe();
	}

	/* ---------- Switch arrival effect (auto test / manual switch) ---------- */

	function regionForNode(name) {
		if (!name) return null;
		var node = S.nodeIndex[name];
		if (node && node.parsed && node.parsed.region) return node.parsed.region;
		var p = parseNode(name);
		return (p && p.region) ? p.region : null;
	}

	function replayAnim(el, cls, ms) {
		if (!el || !el.classList) return;
		el.classList.remove(cls);
		void el.offsetWidth;
		el.classList.add(cls);
		if (el._oceAnimTimer) clearTimeout(el._oceAnimTimer);
		el._oceAnimTimer = setTimeout(function () { el.classList.remove(cls); el._oceAnimTimer = null; }, ms || 1300);
	}

	function flashCurrentUI() {
		if (UI.rail) replayAnim(UI.rail.querySelector('[data-oce="currentCard"]'), 'oce-flash', 1300);
		if (UI.connText) replayAnim(UI.connText, 'oce-flash', 1300);
		if (S.drawer && UI.drawerBody) replayAnim(UI.drawerBody.querySelector('.oce-current'), 'oce-flash', 1300);
	}

	function playSwitchEffect(fromName, toName) {
		if (!toName) return;
		flashCurrentUI();
		if (REDUCED || !R.globe || S.collapsed || S.view !== 'earth' || document.hidden) return;
		var reg = regionForNode(toName);
		if (!reg || reg.lat == null || reg.lon == null) return;
		var fromReg = regionForNode(fromName);
		var sameRegion = !!(fromReg && reg.id === fromReg.id);
		var z = R.globe.getZoom ? R.globe.getZoom() : 1;
		var targetZ = sameRegion ? Math.min(2.6, Math.max(z + 0.12, 2.0)) : Math.max(2.0, Math.min(z, 2.35));
		if (R.arriveTimer) { clearTimeout(R.arriveTimer); R.arriveTimer = null; }
		if (R.globe.clearArrive) R.globe.clearArrive();
		R.globe.focus(reg.lat, reg.lon, targetZ);
		R.arriveTimer = setTimeout(function () {
			R.arriveTimer = null;
			if (R.globe && S.view === 'earth' && !S.collapsed && !document.hidden) R.globe.arrive(reg.id);
		}, sameRegion ? 280 : 620);
		if (S.drawer) {
			S.open[reg.id] = true;
			S.regionFocus = reg.id;
			S.drawerFocusPending = true;
			renderDrawer();
			flashCurrentUI();
		}
	}

	function currentGroupNow() {
		var g = S.groupInfo;
		return (g && typeof g.now === 'string') ? g.now : '';
	}

	function settlePendingSwitch() {
		var ps = S.pendingSwitch;
		if (!ps) return;
		if (!ps.at || Date.now() - ps.at > 15000) { S.pendingSwitch = null; return; }
		var now = currentGroupNow();
		if (!now || now === ps.from) return;
		S.pendingSwitch = null;
		if (now === ps.to || !ps.to) playSwitchEffect(ps.from, now);
	}

	function toggleAutoRotate() {
		if (REDUCED) return;
		S.autoRotate = !S.autoRotate;
		storeSet('autorotate', S.autoRotate ? '1' : '0');
		if (R.globe) R.globe.setAutoRotate(S.autoRotate);
		renderMenu();
		showToast(t(S.autoRotate ? 'autoRotateOnToast' : 'autoRotateOffToast'), { duration: 2200 });
	}

	function focusCurrent() {
		if (!isOnline()) return;
		var cur = currentInfo();
		if (!cur || !cur.parsed || !cur.parsed.region) return;
		if (S.view !== 'earth') setView('earth');
		var key = cur.parsed.region.id;
		S.regionFocus = key;
		S.open[key] = true;
		S.drawer = true;
		S.drawerFocusPending = true;
		renderDrawer();
		if (R.globe && !S.collapsed) {
			var z = R.globe.getZoom ? R.globe.getZoom() : 1;
			R.globe.focus(cur.parsed.region.lat, cur.parsed.region.lon, Math.max(1.9, Math.min(z, 2.4)));
		}
		syncGlobe();
	}

/* ---------- Media view ---------- */

	function mediaValid(d) {
		return !!(d && d.ok === true && d.ready !== false &&
			Array.isArray(d.sites) && d.sites.length > 0 &&
			Array.isArray(d.rows) && d.rows.length > 0);
	}

	function mediaStateHtml(kind, title, sub, btnLabel, btnAct) {
		var h = '<div class="oce-media-state' + (kind === 'error' ? ' bad' : '') + '">';
		if (kind === 'loading') h += '<span class="oce-spinner"></span>';
		else h += icon(kind === 'error' ? 'ban' : 'activity', 24);
		h += '<div class="st-title">' + esc(title) + '</div>';
		if (sub) h += '<div class="st-sub">' + esc(sub) + '</div>';
		if (btnLabel && btnAct) {
			h += '<button type="button" class="oce-btn oce-btn-ghost" data-act="' + btnAct + '">' +
				icon(btnAct === 'mediaRefresh' ? 'refresh' : 'activity', 14) + esc(btnLabel) + '</button>';
		}
		h += '</div>';
		return h;
	}

	function tileHtml(site, d) {
		var name = site && site.name ? String(site.name) : '';
		var isGem = name === 'Gemini';
		var gem = (d && d.gemini && typeof d.gemini === 'object') ? d.gemini : null;
		var h = '<div class="oce-tile lg' + (isGem ? ' gem' : '') + '">';
		h += '<div class="oce-tile-top">' + mono(name) +
			'<div class="tmeta"><div class="sname">' + esc(name) + '</div>' +
			'<div class="shost">' + esc(site && site.host ? site.host : '') + '</div></div>';
		if (isGem && gem) {
			h += '<span class="live">' + icon('spark', 10) +
				esc(gem.ok ? t('liveOk', { v: (gem.delay != null ? gem.delay : '–') + ' ms' }) : t('liveBad')) + '</span>';
		}
		h += '</div>';
		var bestD = (site && site.best && typeof site.best === 'object' && site.best.d != null) ? site.best.d : null;
		var hv = heat(bestD);
		var avail = site && site.avail != null ? site.avail : 0;
		var pool = site && site.pool != null ? site.pool : 0;
		var timeout = site && site.timeout != null ? site.timeout : 0;
		h += '<div class="big"><span class="num ' + hv.tx + '">' + (bestD != null ? esc(bestD) : '–') + '</span>' +
			'<span class="unit">ms</span>' +
			'<div class="avail"><b>' + esc(avail) + '</b>/' + esc(pool) + ' ' + esc(t('availWord')) + '<br>' +
			(timeout > 0 ? '<span class="to">' + esc(t('timeoutN', { n: timeout })) + '</span>' : esc(t('timeoutZero'))) +
			'</div></div>';
		var top = (site && Array.isArray(site.top)) ? site.top : [];
		h += '<div class="toplist">';
		for (var i = 0; i < 3; i++) {
			var tt = top[i];
			var tcls = (tt && tt.d != null) ? heat(tt.d).tx : '';
			h += '<div class="toprow"><span class="rk">' + (i + 1) + '</span>' +
				'<span class="tn">' + (tt ? esc(shortNode(tt.n)) : '—') + '</span>' +
				'<span class="tv ' + tcls + '">' + (tt && tt.d != null ? esc(tt.d + ' ms') : '–') + '</span></div>';
		}
		h += '</div>';
		if (isGem && gem) {
			var val = gem.ok ? '<b>' + esc(t('reachable')) + '</b>' : '<b class="no">' + esc(t('unreachable')) + '</b>';
			var line = t('gemState', { t: hmStr(gem.ts) || '–', v: val });
			h += '<div class="gemstate">' + icon('clock', 12) + '<span>' + line + '</span></div>';
		}
		h += '</div>';
		return h;
	}

	function tilesHtml(d) {
		var video = [], ai = [];
		(d.sites || []).forEach(function (s) {
			if (!s) return;
			if (s.cat === 'AI') ai.push(s);
			else if (s.cat === '其他') return;
			else video.push(s);
		});
		var h = '';
		if (video.length) {
			h += '<div class="oce-sec-label">' + esc(t('secVideo')) + '</div><div class="oce-tiles">' +
				video.map(function (s) { return tileHtml(s, d); }).join('') + '</div>';
		}
		if (ai.length) {
			h += '<div class="oce-sec-label">' + esc(t('secAI')) + '</div><div class="oce-tiles">' +
				ai.map(function (s) { return tileHtml(s, d); }).join('') + '</div>';
		}
		return h;
	}

	function aiPanelHtml(d) {
		var rows = Array.isArray(d.rows) ? d.rows : [];
		var sites = Array.isArray(d.sites) ? d.sites : [];
		var aiSites = [];
		sites.forEach(function (s, i) { if (s && s.cat === 'AI') aiSites.push({ site: s, idx: i }); });
		if (!aiSites.length) return '';
		var cols = aiSites.map(function (a) {
			var list = rows.filter(function (r) {
				return r && !r.block && Array.isArray(r.v) && r.v[a.idx] != null;
			}).sort(function (x, y) {
				var diff = x.v[a.idx] - y.v[a.idx];
				return diff || String(x.n).localeCompare(String(y.n));
			});
			var top = list.slice(0, 8);
			var max = top.length ? top[top.length - 1].v[a.idx] : 1;
			if (!(max > 0)) max = 1;
			var h = '<div class="oce-aicol"><div class="oce-aicol-head">' + mono(a.site.name) +
				'<span class="an">' + esc(a.site.name) + '</span>' +
				'<span class="ab">' + esc(t('aiAvail', { n: list.length, v: list.length ? list[0].v[a.idx] + ' ms' : '–' })) + '</span></div>';
			top.forEach(function (r, i) {
				var v = r.v[a.idx];
				var hv = heat(v);
				var w = Math.max(8, Math.min(100, Math.round(v / max * 100)));
				var p = parseNode(r.n);
				var nm = p.info ? String(r.n) : p.short + (p.route ? ' ' + p.route : '');
				h += '<div class="bar-row' + (r.cur ? ' cur' : '') + '">' +
					'<span class="rk">' + (i + 1) + '</span>' +
					'<span class="bn">' + (r.cur ? '<i></i>' : '') + esc(nm) + '</span>' +
					'<span class="bt"><span class="bf ' + hv.bar + '" style="width:' + w + '%"></span></span>' +
					'<span class="bv ' + hv.tx + '">' + esc(v) + ' ms</span></div>';
			});
			h += '</div>';
			return h;
		}).join('');
		return '<div class="oce-aipanel"><div class="oce-panelhead">' +
			'<div><h4>' + icon('spark', 15) + esc(t('aiPanelTitle')) + '</h4>' +
			'<div class="sub">' + esc(t('aiPanelSub')) + '</div></div>' +
			'<div class="legendline"><span class="oce-dot d-acc"></span>' + esc(t('aiLegend')) + '</div>' +
			'</div><div class="oce-aicols">' + cols + '</div></div>';
	}

	function mediaContentHtml(d) {
		var rows = Array.isArray(d.rows) ? d.rows : [];
		var sites = Array.isArray(d.sites) ? d.sites : [];
		var nonBlock = 0, blocked = 0;
		rows.forEach(function (r) { if (r && r.block) blocked++; else nonBlock++; });
		var h = '';
		h += '<div class="oce-media-head"><div><div class="note">' + esc(t('mediaNote')) + '</div></div>' +
			'<div class="actions">' +
				'<button type="button" class="oce-btn oce-btn-ghost oce-media-refresh' + (S.mediaLoading ? ' oce-spinning' : '') + '" data-act="mediaRefresh">' +
					icon('refresh', 14) + esc(t('refresh')) + '</button>' +
				'<span class="stamp">' + esc(t('updatedAt', { t: timeStr(d.ts) || '–' })) + '</span>' +
			'</div></div>';
		if (S.mediaError) {
			h += '<div class="oce-media-note">' + esc(t('mediaRefreshFail')) + ' · ' + esc(errorText(S.mediaError)) + '</div>';
		}
		h += '<div class="oce-counts">' +
			'<span class="oce-count good"><span class="oce-dot d-ok"></span><b>' + nonBlock + '</b> ' + esc(t('availNodesChip')) + '</span>' +
			'<span class="oce-count bad">' + icon('ban', 12) + '<b>' + blocked + '</b> ' + esc(t('blockedNodesChip')) + '</span>' +
			'<span class="oce-count"><b>' + sites.length + '</b> ' + esc(t('servicesChip')) + '</span>' +
			'<span class="oce-count">' + esc(t('groupChip')) + ' <b>' + esc(d.group || '—') + '</b></span>' +
			'<button type="button" class="oce-count oce-count-accent" data-act="openMatrix">' + icon('table', 12) + esc(t('fullMatrix')) + '</button>' +
		'</div>';
		h += tilesHtml(d);
		h += aiPanelHtml(d);
		var mini = '<i class="heat-h4"></i><i class="heat-h3"></i><i class="heat-h2"></i><i class="heat-h1"></i><i class="heat-h0"></i><i class="none"></i>';
		h += '<div class="oce-matrix-cta">' +
			'<div class="glyph">' + icon('table', 24) + '</div>' +
			'<div class="ctext"><h4>' + esc(t('matrixCtaTitle')) + '</h4>' +
				'<p>' + esc(t('matrixCtaSub', { n: nonBlock, s: sites.length })) + '</p>' +
				'<div class="mini-legend">' + mini + '</div></div>' +
			'<button type="button" class="oce-btn oce-btn-primary" data-act="openMatrix">' +
				esc(t('matrixCtaBtn')) + icon('arrow-right', 15) + '</button>' +
		'</div>';
		return h;
	}

	function renderMedia() {
		if (!UI.mediaView) return;
		var d = S.media;
		if (mediaValid(d)) {
			UI.mediaView.innerHTML = mediaContentHtml(d);
			return;
		}
		if (S.mediaLoading) {
			UI.mediaView.innerHTML = mediaStateHtml('loading', t('mediaLoadingTitle'), t('mediaLoadingSub'));
			return;
		}
		if (S.mediaError) {
			UI.mediaView.innerHTML = mediaStateHtml('error', t('mediaErrTitle'), errorText(S.mediaError), t('mediaRetry'), 'mediaRefresh');
			return;
		}
		if (d && d.ok === true) {
			UI.mediaView.innerHTML = mediaStateHtml('empty', t('mediaEmptyTitle'), t('mediaEmptySub'), t('refresh'), 'mediaRefresh');
			return;
		}
		UI.mediaView.innerHTML = mediaStateHtml('loading', t('mediaLoadingTitle'), t('mediaLoadingSub'));
	}

/* ---------- Full-screen matrix sheet ---------- */

	function closestAct(node) {
		while (node && node !== document) {
			if (node.getAttribute && node.getAttribute('data-act')) return node;
			node = node.parentNode;
		}
		return null;
	}

	function matrixSortValue(r) {
		if (!r) return null;
		if (typeof r.ai === 'number') return r.ai;
		if (typeof r.med === 'number') return r.med;
		return null;
	}

	function sortedMatrixRows(d) {
		var non = (d.rows || []).filter(function (r) { return r && !r.block; });
		var blocked = (d.rows || []).filter(function (r) { return r && r.block; });
		function cmp(a, b) {
			var va = matrixSortValue(a), vb = matrixSortValue(b);
			if (va == null && vb == null) return String(a.n).localeCompare(String(b.n));
			if (va == null) return 1;
			if (vb == null) return -1;
			if (va !== vb) return va - vb;
			return String(a.n).localeCompare(String(b.n));
		}
		non.sort(cmp); blocked.sort(cmp);
		return { non: non, blocked: blocked, all: non.concat(blocked) };
	}

	function matrixRowHtml(r, sites) {
		var p = parseNode(r.n);
		var name = p.info ? String(r.n) : p.compact;
		var rowCls = [];
		if (r.cur) rowCls.push('currow');
		if (r.block) rowCls.push('blocked');
		var flag = r.cur ? 'd-ok' : (r.block ? 'd-idle' : 'd-acc');
		var h = '<tr' + (rowCls.length ? ' class="' + rowCls.join(' ') + '"' : '') + '>' +
			'<td class="nm"><div class="nwrap">' +
				'<span class="flag ' + flag + '"></span>' +
				'<span class="nm-t">' + esc(name) + '</span>' +
				(p.route ? '<span class="tag">' + esc(p.route) + '</span>' : '') +
				(r.cur ? '<span class="tag cur">' + esc(t('currentTag')) + '</span>' : '') +
				(r.fav ? '<span class="fav-ico" title="' + esc(t('favTitle')) + '">' + icon('star', 12) + '</span>' : '') +
				(r.block ? '<span class="block-ico" title="' + esc(t('blockedTitle')) + '">' + icon('ban', 12) + '</span>' : '') +
			'</div></td>';
		var vals = Array.isArray(r.v) ? r.v : [];
		for (var k = 0; k < sites.length; k++) {
			var v = vals[k];
			if (v === undefined) v = null;
			var hv = heat(v);
			var curCell = r.cur && sites[k] && sites[k].cat === 'AI';
			h += '<td class="cell ' + hv.cls + (curCell ? ' curcell' : '') + '">' + (v == null ? '–' : esc(v)) + '</td>';
		}
		h += '</tr>';
		return h;
	}

	function matrixTableHtml(d, rows) {
		var sites = Array.isArray(d.sites) ? d.sites : [];
		var h = '<table class="mx"><colgroup><col style="width:250px">';
		for (var c = 0; c < sites.length; c++) h += '<col>';
		h += '</colgroup><thead><tr><th class="n">' + esc(t('matrixColNode')) + '</th>';
		sites.forEach(function (s) {
			h += '<th class="' + (s && s.cat === 'AI' ? 'ai-col' : '') + '"><span class="thl">' +
				mono(s ? s.name : '') + '<span>' + esc(s ? s.name : '') + '</span></span></th>';
		});
		h += '</tr></thead><tbody>';
		rows.forEach(function (r) { h += matrixRowHtml(r, sites); });
		h += '</tbody></table>';
		return h;
	}

	function matrixLegendHtml() {
		return '<div class="oce-legend">' +
			'<span><i class="heat-h4"></i>≤300</span>' +
			'<span><i class="heat-h3"></i>≤500</span>' +
			'<span><i class="heat-h2"></i>≤1000</span>' +
			'<span><i class="heat-h1"></i>≤2000</span>' +
			'<span><i class="heat-h0"></i>&gt;2000</span>' +
			'<span><i class="none"></i>' + esc(t('legendTimeout')) + '</span>' +
		'</div>';
	}

	function matrixCloseBtnHtml() {
		return '<button type="button" class="oce-btn oce-btn-ghost" data-act="closeMatrix">' +
			icon('x', 14) + esc(t('close')) + '</button>';
	}

	function renderMatrix(preserveScroll) {
		if (!S.matrixOpen || !UI.matrixSheet) return;
		if (preserveScroll && UI.matrixScroll) S.matrixScroll = UI.matrixScroll.scrollTop;
		var d = S.media;
		if (!mediaValid(d)) {
			UI.matrixScroll = null;
			var bodyHtml;
			if (S.mediaLoading) bodyHtml = mediaStateHtml('loading', t('matrixLoading'), '');
			else if (S.mediaError) bodyHtml = mediaStateHtml('error', t('mediaErrTitle'), errorText(S.mediaError), t('mediaRetry'), 'mediaRefresh');
			else bodyHtml = mediaStateHtml('empty', t('matrixEmptyTitle'), t('matrixEmptySub'), t('refresh'), 'mediaRefresh');
			UI.matrixSheet.innerHTML = '<div class="sheet-head"><div><h3>' + esc(t('matrixTitle')) + '</h3></div>' +
				matrixCloseBtnHtml() + '</div>' + bodyHtml;
			return;
		}
		var sites = Array.isArray(d.sites) ? d.sites : [];
		var rows = sortedMatrixRows(d);
		var nonBlock = rows.non.length;
		var total = rows.all.length;
		var html = '<div class="sheet-head">' +
			'<div><h3>' + esc(t('matrixTitle')) + '</h3>' +
			'<div class="sub">' + esc(t('matrixSub', { n: nonBlock, s: sites.length, t: timeStr(d.ts) || '–' })) + '</div></div>' +
			matrixCloseBtnHtml() + '</div>' +
			matrixLegendHtml() +
			'<div class="mx-scroll">' + matrixTableHtml(d, rows.all) + '</div>' +
			'<div class="sheet-foot">' +
				'<span class="dotitem"><span class="oce-dot d-acc"></span>' + esc(t('matrixFootCur')) + '</span>' +
				'<span class="dotitem"><span class="oce-dot d-ok"></span>' + esc(t('matrixFootAvail')) + '</span>' +
				'<span class="grow"></span>' +
				'<span>' + esc(t('matrixFootScroll', { n: total })) + '</span>' +
			'</div>';
		UI.matrixSheet.innerHTML = html;
		UI.matrixScroll = UI.matrixSheet.querySelector('.mx-scroll');
		var target = S.matrixScroll || 0;
		if (UI.matrixScroll) UI.matrixScroll.scrollTop = target;
		requestAnimationFrame(function () {
			if (S.matrixOpen && UI.matrixScroll) UI.matrixScroll.scrollTop = S.matrixScroll || 0;
		});
	}

	function openMatrix() {
		if (S.matrixOpen) return;
		if (!mediaValid(S.media)) {
			if (!S.mediaLoading) {
				S.mediaFetchedAt = 0;
				fetchMedia(true);
			}
			showToast(t('matrixLoading'), { duration: 2200 });
			return;
		}
		S.matrixOpen = true;
		S.matrixScroll = 0;
		document.body.classList.add('oce-matrix-open');
		var root = document.createElement('div');
		root.className = 'oce-matrix-root';
		root.id = 'oce-matrix-root';
		root.innerHTML = '<div class="matrix-overlay" data-act="closeMatrix"></div>' +
			'<div class="matrix-sheet" role="dialog" aria-modal="true" aria-label="' + esc(t('matrixTitle')) + '"></div>';
		UI.matrixRoot = root;
		UI.matrixSheet = root.querySelector('.matrix-sheet');
		UI.matrixScroll = null;
		root.addEventListener('click', function (ev) {
			var actEl = closestAct(ev.target);
			if (actEl && actEl.getAttribute('data-act') === 'closeMatrix') {
				ev.preventDefault();
				closeMatrix();
			}
		});
		document.body.appendChild(root);
		renderMatrix(false);
	}

	function closeMatrix() {
		if (!S.matrixOpen && !UI.matrixRoot) return;
		S.matrixOpen = false;
		S.matrixScroll = 0;
		document.body.classList.remove('oce-matrix-open');
		if (UI.matrixRoot && UI.matrixRoot.parentNode) UI.matrixRoot.parentNode.removeChild(UI.matrixRoot);
		UI.matrixRoot = null;
		UI.matrixSheet = null;
		UI.matrixScroll = null;
	}

/* ---------- Media fetch / auto-test polling ---------- */

	function fetchMedia(manual) {
		manual = !!manual;
		if (S.mediaLoading) {
			if (manual) S.mediaQueued = true;
			return;
		}
		S.mediaLoading = true;
		S.mediaError = null;
		S.mediaLastTry = Date.now();
		renderMedia();
		apiRequest('GET', 'ocspeed-media', null, 20000).then(function (res) {
			S.mediaLoading = false;
			if (res && res.ok === true) {
				S.media = res;
				S.mediaError = null;
				S.mediaFetchedAt = Date.now();
			} else {
				S.mediaError = (res && res.error) || 'upstream_error';
				if (manual) showToast(t('mediaRefreshFail'), { error: true });
			}
			renderMedia();
			renderRail();
			renderTabs();
			if (S.matrixOpen) renderMatrix(true);
			if (S.mediaQueued) {
				S.mediaQueued = false;
				fetchMedia(false);
			}
		});
	}

	function maybeFetchMedia() {
		if (S.mediaLoading) return;
		var stale = !S.media || !mediaValid(S.media) || (Date.now() - S.mediaFetchedAt > 30000);
		if (!stale) return;
		if (S.mediaError && (Date.now() - S.mediaLastTry) < 4000) return;
		fetchMedia(false);
	}

	function updateOcsAutoKey(res) {
		S.ocsAutoKey = String((res && res.last_run) || 0) + '|' +
			String(res && res.switched) + '|' +
			String((res && res.status_now) || '') + '|' +
			String((res && res.duration) || 0);
	}

	function afterAutoRunDone() {
		S.mediaFetchedAt = 0;
		fetchSummary(true);
		if (S.view === 'media' || S.matrixOpen) fetchMedia(false);
	}

	function refreshLockUI() {
		renderHeader();
		renderRail();
		renderMenu();
		if (S.drawer) renderDrawer();
		syncGlobe();
	}

	function doSchedToggle() {
		if (S.schedBusy || !S.ocs) return;
		var want = !S.ocs.enabled;
		S.schedBusy = true;
		renderRail();
		renderMenu();
		apiRequest('POST', 'ocspeed-auto', { enabled: want }, 15000).then(function (res) {
			S.schedBusy = false;
			if (res && res.ok === true) {
				S.ocs = res;
				S.schedKey = schedKeyOf(res);
				updateOcsAutoKey(res);
				renderHeader();
				renderRail();
				renderMenu();
				showToast(res.enabled === true ? t('schedOnToast', { n: schedInterval() }) : t('schedOffToast'));
			} else {
				renderRail();
				renderMenu();
				showToast(t('schedFail'), { error: true });
				kickOcs(0);
			}
		});
	}

	function applyOcs(res) {
		var now = Date.now();
		if (!res || res.ok !== true) {
			if (S.autoByUser && (now - S.autoStartAt) > 30000) {
				S.autoByUser = false;
				S.autoSeenBusy = false;
				S.autoBusy = false;
				refreshLockUI();
				showToast(t('autoFailed'), { error: true });
			}
			return;
		}
		var rawBusy = !!res.busy;
		var pct = clamp(Math.round(Number(res.pct) || 0), 0, 100);
		if (S.autoByUser) {
			if (rawBusy) {
				S.autoSeenBusy = true;
				S.autoBusy = true;
				S.autoPct = pct;
				S.ocs = res;
				renderHeader();
				syncGlobe();
				return;
			}
			if (!S.autoSeenBusy && (now - S.autoStartAt) < 2500) {
				// The background script may need a moment to create its lock.
				S.autoBusy = true;
				S.ocs = res;
				renderHeader();
				syncGlobe();
				return;
			}
			var prevLast = Number(S.autoPrevLastRun) || 0;
			var newLast = Number(res.last_run) || 0;
			var switched = res.switched === true && !!res.status_now;
			S.autoByUser = false;
			S.autoSeenBusy = false;
			S.autoBusy = false;
			S.autoPct = 100;
			S.ocs = res;
			S.schedKey = schedKeyOf(res);
			updateOcsAutoKey(res);
			S.autoNotifiedKey = S.ocsAutoKey;
			S.ocsKeyInit = true;
			refreshLockUI();
			if (newLast === prevLast) showToast(t('autoFailed'), { error: true });
			else if (switched) {
				S.pendingSwitch = { from: currentGroupNow(), to: res.status_now, at: Date.now() };
				showToast(t('autoSwitched', { name: nodeShort(res.status_now) }));
			} else showToast(t('autoDoneKeep'));
			afterAutoRunDone();
			return;
		}
		var wasBusy = !!S.autoBusy;
		var schedKey = schedKeyOf(res);
		var schedChanged = S.schedKey !== schedKey;
		if (rawBusy && !wasBusy) S.pendingSwitch = null;
		S.autoBusy = rawBusy;
		S.autoPct = rawBusy ? pct : 100;
		S.ocs = res;
		S.schedKey = schedKey;
		var prevKey = S.ocsAutoKey;
		updateOcsAutoKey(res);
		var autoChanged = prevKey !== S.ocsAutoKey;
		if (wasBusy !== rawBusy) {
			refreshLockUI();
		} else if (rawBusy) {
			renderHeader();
			syncGlobe();
		} else if (autoChanged || schedChanged) {
			renderHeader();
			renderRail();
			renderMenu();
		}
		var keyInit = S.ocsKeyInit;
		var announced = false;
		if (!keyInit) {
			// First poll after opening the page: remember the current run silently.
			S.ocsKeyInit = true;
			S.autoNotifiedKey = S.ocsAutoKey;
		} else if (!rawBusy && S.ocsAutoKey && S.autoNotifiedKey !== S.ocsAutoKey) {
			// A run finished that this card did not start itself (ocspeed page
			// button or its scheduled cron); give the same result feedback. The
			// key check also covers very short runs that start and finish between
			// two idle polls.
			S.autoNotifiedKey = S.ocsAutoKey;
			announced = true;
			if (res.switched === true && res.status_now) {
				S.pendingSwitch = { from: currentGroupNow(), to: res.status_now, at: Date.now() };
				showToast(t('autoSwitched', { name: nodeShort(res.status_now) }));
			} else showToast(t('autoDoneKeep'));
		}
		if (!rawBusy && (wasBusy || announced)) afterAutoRunDone();
	}

	function schedKeyOf(res) {
		return String(!!(res && res.enabled)) + '|' + String((res && res.interval) || '') + '|' + String((res && res.group) || '');
	}

	function fetchOcs() {
		if (S.ocsInflight) return Promise.resolve(false);
		S.ocsInflight = true;
		return apiRequest('GET', 'ocspeed', null, 12000).then(function (res) {
			S.ocsInflight = false;
			applyOcs(res);
			return true;
		});
	}

	function scheduleOcs(delay) {
		if (S.ocsTimer) {
			clearTimeout(S.ocsTimer);
			S.ocsTimer = null;
		}
		S.ocsTimer = setTimeout(function () {
			S.ocsTimer = null;
			ocsTick();
		}, delay);
	}

	function kickOcs(delay) {
		scheduleOcs(typeof delay === 'number' ? delay : 0);
	}

	function ocsTick() {
		if (document.hidden) {
			scheduleOcs(5000);
			return;
		}
		fetchOcs().then(function () {
			scheduleOcs(S.autoBusy ? 1500 : 5000);
		});
	}

	function startAutoTest() {
		if (S.autoBusy) {
			showToast(t('autoLocked'), { duration: 2200 });
			return;
		}
		if (S.autoPosting) return;
		S.autoPosting = true;
		apiRequest('POST', 'ocspeed-run', {}, 15000).then(function (res) {
			S.autoPosting = false;
			if (res && res.ok === true) {
				S.autoByUser = true;
				S.autoSeenBusy = false;
				S.pendingSwitch = null;
				S.autoStartAt = Date.now();
				S.autoPrevLastRun = (S.ocs && S.ocs.last_run) || 0;
				S.autoPrevNow = (S.ocs && S.ocs.status_now) || '';
				S.autoBusy = true;
				S.autoPct = 0;
				refreshLockUI();
				kickOcs(900);
				return;
			}
			if (res && res.error === 'busy') {
				S.autoByUser = false;
				S.autoBusy = true;
				S.autoPct = clamp(Math.round(Number(res.pct) || 0), 0, 100);
				refreshLockUI();
				showToast(t('autoLocked'), { duration: 2200 });
				kickOcs(300);
				return;
			}
			showToast(errorText(res && res.error, res), { error: true });
		});
	}

/* ---------- State / actions ---------- */

	function syncViewVisibility() {
		var earth = S.view !== 'media';
		if (UI.earthView) UI.earthView.hidden = !earth;
		if (UI.mediaView) UI.mediaView.hidden = earth;
		if (UI.tier) UI.tier.hidden = !earth;
	}

	function renderAll() {
		if (!UI.card) return;
		UI.card.classList.toggle('oce-collapsed', !!S.collapsed && !isSub);
		syncViewVisibility();
		renderMenu();
		renderHeader();
		renderBanner();
		renderTabs();
		renderTier();
		renderRail();
		renderDrawer();
		renderMedia();
		syncGlobe();
	}

	function refreshUI() {
		if (!UI.card) return;
		renderHeader();
		renderBanner();
		renderTabs();
		renderTier();
		renderRail();
		if (S.drawer) renderDrawer();
		if (S.view === 'media') renderMedia();
		syncGlobe();
		settlePendingSwitch();
	}

	function setView(v) {
		v = v === 'media' ? 'media' : 'earth';
		if (S.view === v) {
			if (v === 'media') maybeFetchMedia();
			return;
		}
		S.view = v;
		storeSet('view', v);
		if (v !== 'earth') closeDrawer();
		syncViewVisibility();
		renderHeader();
		renderTabs();
		renderTier();
		if (v === 'earth') {
			ensureGlobe();
			renderRail();
			if (R.globe) {
				requestAnimationFrame(function () {
					if (R.globe) {
						R.globe.resize();
						syncGlobe();
					}
				});
			}
			if (S.collapsed) syncGlobe();
		} else {
			renderMedia();
			maybeFetchMedia();
			syncGlobe();
		}
	}

	function closeMenu() {
		if (!S.menuOpen) return;
		S.menuOpen = false;
		renderMenu();
	}

	function toggleCollapse() {
		if (isSub) return;
		S.collapsed = !S.collapsed;
		storeSet('collapsed', S.collapsed ? '1' : '0');
		closeMenu();
		if (S.collapsed) closeDrawer();
		if (UI.card) UI.card.classList.toggle('oce-collapsed', !!S.collapsed && !isSub);
		renderMenu();
		renderHeader();
		if (!S.collapsed) {
			syncViewVisibility();
			ensureGlobe();
			if (R.globe) R.globe.resize();
			renderAll();
			if (S.view === 'media') maybeFetchMedia();
			fetchSummary(false);
		} else {
			syncGlobe();
		}
	}

	function doSwitch(name) {
		var g = S.groupInfo;
		if (!g) return;
		if (S.autoBusy) {
			showToast(t('autoLocked'), { duration: 2500 });
			return;
		}
		if (S.switching) return;
		var node = S.nodeIndex[name];
		if (node && node.block) {
			showToast(t('errBlocked'), { error: true });
			return;
		}
		if (!g.selectable) {
			showToast(t('errReadonly'), { error: true });
			return;
		}
		if (name === g.now) return;
		if (!isOnline()) {
			showToast(t('errClashDown'), { error: true });
			return;
		}
		var prevNow = typeof g.now === 'string' && g.now ? g.now : null;
		S.switching = true;
		S.switchTarget = name;
		renderRail();
		if (S.drawer) renderDrawer();
		apiRequest('POST', 'openclash-select', { group: g.name, name: name }).then(function (res) {
			S.switching = false;
			S.switchTarget = null;
			if (!res || res.ok !== true) {
				renderRail();
				if (S.drawer) renderDrawer();
				showToast(errorText(res && res.error, res), { error: true });
				return;
			}
			S.epoch = (S.epoch || 0) + 1;
			S.sig = '';
			g.now = name;
			S.data.ts = Math.floor(Date.now() / 1000);
			S.lastUpdate = S.data.ts;
			var target = node || { parsed: parseNode(name) };
			if (target.parsed && target.parsed.region) {
				S.focusRegion = target.parsed.region.id;
				S.open[S.focusRegion] = true;
			}
			S.undo = { group: g.name, oldName: prevNow, newName: name };
			rebuild();
			renderAll();
			S.pendingSwitch = null;
			playSwitchEffect(prevNow, name);
			S.mediaFetchedAt = 0;
			if (S.view === 'media' || S.matrixOpen) fetchMedia(false);
			showToast(t('switched', { name: nodeShort(name) }), prevNow ? { undo: doUndo, duration: 5000 } : { duration: 4000 });
			fetchSummary(true);
		});
	}

	function doUndo() {
		var u = S.undo;
		if (!u || !u.oldName || S.switching) return;
		if (S.autoBusy) {
			showToast(t('autoLocked'), { duration: 2500 });
			return;
		}
		S.switching = true;
		S.switchTarget = u.oldName;
		renderRail();
		if (S.drawer) renderDrawer();
		apiRequest('POST', 'openclash-select', { group: u.group, name: u.oldName }).then(function (res) {
			S.switching = false;
			S.switchTarget = null;
			if (!res || res.ok !== true) {
				renderRail();
				if (S.drawer) renderDrawer();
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
			S.pendingSwitch = null;
			playSwitchEffect(u.newName, u.oldName);
			showToast(t('undone'));
			fetchSummary(true);
		});
	}

	function doTestGroup() {
		var g = S.groupInfo;
		if (!g) return;
		if (S.autoBusy) {
			showToast(t('autoLocked'), { duration: 2500 });
			return;
		}
		if (S.testing || S.switching) return;
		if (!isOnline()) {
			showToast(t('errClashDown'), { error: true });
			return;
		}
		S.testing = true;
		refreshLockUI();
		syncGlobe();
		if (R.globe && R.globe.getZoom && R.globe.getZoom() > 1.35 && !S.collapsed && S.view === 'earth') R.globe.resetView();
		apiRequest('POST', 'openclash-delay', { group: g.name }).then(function (res) {
			S.testing = false;
			if (!res || res.ok !== true) {
				refreshLockUI();
				syncGlobe();
				showToast(errorText(res && res.error, res), { error: true });
				return;
			}
			var n = applyDelays(res.delays || {});
			renderAll();
			syncGlobe();
			showToast(t('testDone', { n: n }));
			fetchSummary(true);
		});
	}

	function doTestNode(name) {
		var g = S.groupInfo;
		if (!g) return;
		if (S.autoBusy) {
			showToast(t('autoLocked'), { duration: 2500 });
			return;
		}
		var node = S.nodeIndex[name];
		if (node && node.block) {
			showToast(t('errBlocked'), { error: true });
			return;
		}
		if (S.testingNode || S.switching) return;
		if (!isOnline()) {
			showToast(t('errClashDown'), { error: true });
			return;
		}
		S.testingNode = name;
		if (node && node.parsed && node.parsed.region) {
			S.regionFocus = node.parsed.region.id;
			S.open[S.regionFocus] = true;
			if (R.globe && !S.collapsed && S.view === 'earth') {
				var z = R.globe.getZoom ? R.globe.getZoom() : 1;
				R.globe.focus(node.parsed.region.lat, node.parsed.region.lon, Math.max(1.8, Math.min(z, 2.6)));
			}
		}
		renderRail();
		if (S.drawer) renderDrawer();
		syncGlobe();
		apiRequest('POST', 'openclash-delay', { group: g.name, name: name }).then(function (res) {
			S.testingNode = null;
			if (!res || res.ok !== true) {
				refreshLockUI();
				syncGlobe();
				showToast(errorText(res && res.error, res), { error: true });
				return;
			}
			var delays = res.delays || {};
			var d = typeof delays[name] === 'number' && delays[name] > 0 ? Math.round(delays[name]) : null;
			applyDelays(delays);
			renderAll();
			syncGlobe();
			var probed = S.nodeIndex[name];
			if (R.globe && probed && probed.parsed && probed.parsed.region) {
				R.globe.flash(probed.parsed.region.id, !!d);
			}
			if (d) showToast(t('testNodeDone', { name: nodeShort(name), v: t('ms', { n: d }) }));
			else showToast(t('testNodeFail', { name: nodeShort(name) }));
			fetchSummary(true);
		});
	}

	function onGroupClick(name) {
		if (!name || S.active === name) return;
		S.active = name;
		storeSet('group', name);
		S.open = {};
		S._openedInit = false;
		S.regionFocus = null;
		S.undo = null;
		rebuild();
		renderAll();
		var cur = currentInfo();
		if (cur && cur.parsed && cur.parsed.region && R.globe && S.view === 'earth') {
			var z = R.globe.getZoom ? R.globe.getZoom() : 1;
			R.globe.focus(cur.parsed.region.lat, cur.parsed.region.lon, Math.max(1.6, Math.min(z, 2.4)));
		}
	}

/* ---------- Events ---------- */

	function refreshState() {
		fetchSummary(true);
		kickOcs(0);
		if (S.view === 'media' || S.matrixOpen) {
			S.mediaFetchedAt = 0;
			maybeFetchMedia();
		}
	}

	function onNodeClick(name) {
		if (S.autoBusy) {
			showToast(t('autoLocked'), { duration: 2500 });
			return;
		}
		var node = findNode(name);
		if (!node) return;
		if (node.block) {
			showToast(t('errBlocked'), { error: true });
			return;
		}
		if (node.current) return;
		doSwitch(name);
	}

	function onCardClick(ev) {
		var el = closestAct(ev.target);
		if (!el || !UI.card || !UI.card.contains(el)) return;
		var act = el.getAttribute('data-act');
		if (act === 'more') {
			S.menuOpen = !S.menuOpen;
			renderMenu();
			return;
		}
		if (S.menuOpen && el !== UI.moreBtn && !(UI.menu && UI.menu.contains(el))) closeMenu();
		switch (act) {
			case 'svc': doServiceToggle(); break;
			case 'autotest': startAutoTest(); break;
			case 'collapse': toggleCollapse(); break;
			case 'schedAuto': closeMenu(); doSchedToggle(); break;
			case 'autorotate': closeMenu(); toggleAutoRotate(); break;
			case 'refreshState': closeMenu(); refreshState(); break;
			case 'tab': setView(el.getAttribute('data-view')); closeMenu(); break;
			case 'group': onGroupClick(el.getAttribute('data-group')); break;
			case 'conn': focusCurrent(); break;
			case 'retry': fetchSummary(true); kickOcs(0); break;
			case 'openDrawer': openDrawer(null); break;
			case 'closeDrawer': closeDrawer(); break;
			case 'testAll': doTestGroup(); break;
			case 'regionToggle': onRegionToggle(el.getAttribute('data-region')); break;
			case 'node': onNodeClick(el.getAttribute('data-node')); break;
			case 'rowSwitch':
				if (S.autoBusy) showToast(t('autoLocked'), { duration: 2500 });
				else doSwitch(el.getAttribute('data-node'));
				break;
			case 'rowTest':
				if (S.autoBusy) showToast(t('autoLocked'), { duration: 2500 });
				else doTestNode(el.getAttribute('data-node'));
				break;
			case 'zoomIn': if (R.globe) R.globe.zoomBy(1.35); break;
			case 'zoomOut': if (R.globe) R.globe.zoomBy(1 / 1.35); break;
			case 'zoomReset': if (R.globe) R.globe.resetView(); break;
			case 'toastBtn': {
				var fn = S.toastAction;
				if (typeof fn === 'function') {
					hideToast();
					fn();
				}
				break;
			}
			case 'mediaRefresh': fetchMedia(true); break;
			case 'openMatrix': openMatrix(); break;
			case 'closeMatrix': closeMatrix(); break;
			default: break;
		}
	}

	function onCardKeydown(ev) {
		if (ev.key !== 'Enter' && ev.key !== ' ') return;
		var el = closestAct(ev.target);
		if (!el || el.getAttribute('data-act') !== 'node') return;
		if (el.getAttribute('role') !== 'button') return;
		ev.preventDefault();
		onNodeClick(el.getAttribute('data-node'));
	}

	function onDocKeydown(ev) {
		if (ev.key !== 'Escape' && ev.key !== 'Esc') return;
		if (S.matrixOpen) {
			ev.preventDefault();
			closeMatrix();
			return;
		}
		if (S.drawer) {
			ev.preventDefault();
			closeDrawer();
			return;
		}
		if (S.menuOpen) {
			ev.preventDefault();
			closeMenu();
		}
	}

	function bindEvents() {
		if (!UI.card) return;
		UI.card.addEventListener('click', onCardClick);
		UI.card.addEventListener('keydown', onCardKeydown);
		document.addEventListener('click', function (ev) {
			if (!S.menuOpen) return;
			var tg = ev.target;
			if (UI.menu && UI.menu.contains(tg)) return;
			if (UI.moreBtn && UI.moreBtn.contains(tg)) return;
			closeMenu();
		});
		document.addEventListener('keydown', onDocKeydown);
		document.addEventListener('visibilitychange', function () {
			syncGlobe();
			if (R.globe && S.view === 'earth' && !S.collapsed && !document.hidden) {
				requestAnimationFrame(function () { if (R.globe) R.globe.resize(); });
			}
			if (!document.hidden) {
				if (!S.loading && (!S.collapsed || S.serviceBusy)) fetchSummary(false);
				kickOcs(0);
				if (S.view === 'media' || S.matrixOpen) maybeFetchMedia();
			}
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

	function boot() {
		injectCss();
		document.body.classList.add('oce-simplified');
		var view = document.getElementById('view') || document.getElementById('maincontent') || document.body;
		var card = buildCard();
		view.insertBefore(card, view.firstChild);
		cacheUI(card);
		bindEvents();
		renderAll();
		R.regionsP = loadScriptOnce('regions', ROOT + 'openclash-earth/regions.js?v=' + encodeURIComponent(VER)).catch(function () { return null; });
		R.regionsP.then(function () {
			fetchSummary(false);
			kickOcs(0);
			if (S.view === 'media') maybeFetchMedia();
			else ensureGlobe();
		});
		setInterval(function () {
			if (document.hidden) return;
			if (!S.collapsed && !S.loading) fetchSummary(false);
			if (S.view === 'media' || S.matrixOpen) maybeFetchMedia();
		}, 12000);
	}

	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
	else boot();
})();
