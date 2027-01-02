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
			schedSync: '与自动测速同步', schedTarget: '目标组 {g}',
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
			autoBlockedNote: '不参与自动测速（仍可手动切换和测速）',
			updatedAt: '{t} 更新', updatedNever: '尚未更新', updatedLoading: '读取中…',
			noNodes: '当前组没有可显示的节点', nodeLoading: '正在读取节点…',
			other: '未识别地区', otherSub: '名称里没有找到地区',
			nodesUnit: '个节点', regionsUnit: '个地区', best: '最佳', clusterHint: '点击放大查看', clickRegion: '点击聚焦到列表',
			switchNode: '切换到此节点', testNode: '测试延迟',
			retry: '重试', loading: '正在连接 OpenClash…',
			origin: '本地', originTitle: '本地真实出口', originHint: '点击重新探测公网 IP 位置', originIpLoading: '正在探测公网 IP…', originLocating: '正在重新定位公网 IP…', legendExit: '当前出口', legendNormal: '正常/聚合', legendSlow: '较慢', legendVerySlow: '很慢', originIpToast: '本地公网 IP：{ip}（{place}）', originDetectFail: '公网 IP 定位失败，请稍后再试', globeHint: '拖动旋转 · 滚轮缩放 · 点击区域聚焦', globeHintTouch: '单指拖动旋转 · 双指捏合缩放 · 点按区域', legendNormalTip: '延迟 <300ms（含区域聚合）', legendSlowTip: '延迟 300–600ms', legendVerySlowTip: '延迟 >600ms', legendExitTip: '当前出口位置，光环颜色随延迟变化', searchPh: '搜索节点或地区…', searchAria: '搜索节点或地区', sortBest: '延迟优先', sortBestTitle: '按最低延迟从低到高排列', sortDefaultTitle: '恢复默认排序', expandAll: '全部展开', collapseAll: '全部收起', clearSearch: '清除搜索', noMatch: '没有找到匹配的节点', drawerMatchCnt: '匹配 {n} 节点', zoomIn: '放大', zoomOut: '缩小', resetView: '重置视角',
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
			matrixSub: '{n} 个可用节点 × {s} 项服务 · 按 AI 中位延迟升序 · 探测于 {t}',
			close: '关闭', matrixFootCur: '当前出口高亮', matrixFootAvail: '可用节点', matrixFootScroll: '共 {n} 行 · 表头吸顶 · 点击行可切换节点',
			matrixColNode: '节点', legendTimeout: '超时 / 不可达',
			matrixLoading: '正在读取矩阵…', matrixEmptyTitle: '暂无矩阵数据',
			matrixEmptySub: '等待流媒体探测完成后显示节点 × 服务延迟。',
			mediaLoadingTitle: '正在读取流媒体探测数据…', mediaLoadingSub: '首次读取可能需要几秒钟。',
			mediaErrTitle: '读取流媒体探测失败', mediaRetry: '重试',
			mediaEmptyTitle: '尚无流媒体探测数据', mediaEmptySub: '等待 ocspeed 完成一次流媒体探测后，这里会显示各站点的可达延迟。',
			mediaRefreshFail: '刷新失败，当前显示上次探测结果',
			mediaProbeAt: '探测于 {t}', mediaRefreshTitle: '重新读取 ocspeed 已保存的探测结果（不会重新测速），新数据来自定时或手动自动测速', clickSwitchTip: '点击切换到此节点', mediaRetest: '重测延迟', mediaRetestTitle: '重新实测 6 个网站的延迟并更新列表，不会切换当前节点（约需 20–30 秒）', empty: '暂无可用节点',
			tabAdvanced: '高级功能', advancedTitle: '高级功能',
			advSubtitle: 'OpenClash 运行与流量接管设置 · 重启生效项会短暂中断网络',
			advRunOn: '运行中', advRunOff: '已停止', advRefresh: '刷新',
			advModeTitle: '代理模式', advModeDesc: '规则：按分流规则走代理；全局：全部流量走代理；直连：不代理。切换后立即生效并写入配置。',
			advModeRule: '规则', advModeGlobal: '全局', advModeDirect: '直连',
			advModeChanged: '代理模式已切换为{name}', advModePending: '已保存{name}，将在重启或下次启动 OpenClash 后生效',
			advChinaTitle: '绕过中国大陆 IP', advChinaDesc: '让指定地区的流量绕过代理直连，降低延迟与代理负载；修改需重启 OpenClash。',
			advChina0: '关闭', advChina1: '绕过大陆', advChina2: '绕过海外',
			advTunTitle: 'TUN 模式', advTunDesc: '通过 TUN 虚拟网卡接管流量（含 UDP / ICMP），适合全局透明代理；切换需重启 OpenClash。',
			advTunBadge: '重启生效', advStack: '栈：{s}',
			advTrafficTitle: '流量与 DNS 选项', advRouterSelf: '路由自身代理', advRouterSelfDesc: '让路由器本机流量也走代理（仅规则模式有效）',
			advUdp: 'UDP 代理', advUdpDesc: '转发 UDP 流量（需节点支持；TUN 模式下由 TUN 接管）',
			advQuic: '禁用 QUIC', advQuicDesc: '拦截 UDP/443，避免 QUIC 影响代理分流',
			advIpv6: 'IPv6 代理', advIpv6Desc: '代理 IPv6 流量（需终端网关与 DNS 指向路由器）',
			advRestartNote: '标有“重启生效”的修改在保存后会重启 OpenClash，网络可能短暂中断约 10–30 秒。',
			advApply: '保存并应用', advApplyN: '保存并应用（{n}）', advDiscard: '还原修改', advApplying: '正在重启并应用…',
			advApplyingTitle: '正在重启 OpenClash 并应用设置…', advApplyingSub: '自动检测服务恢复状态，通常需要 10–30 秒，请稍候',
			advNoChange: '没有需要应用的修改', advAppliedOk: '高级设置已应用', advApplyPending: '设置已保存，将在下次启动 OpenClash 时生效',
			advApplyTimeout: '等待 OpenClash 恢复超时，请稍后手动刷新状态', advApplyFail: '应用高级设置失败，请重试',
			advAutoBusy: '自动测速进行中，请稍后再应用设置', advRate: '操作过于频繁，请 {s} 秒后再试', advBadRequest: '设置值无效，已取消应用', advUnavailable: '当前环境无法写入 OpenClash 配置',
			advLoading: '正在读取 OpenClash 设置…', advEmpty: '暂时无法读取 OpenClash 设置', advRetry: '重试', advDirty: '待应用'
		},
		en: {
			earthTitle: 'Earth Node Picker', mediaTitle: 'Streaming Unlock',
			autoTest: 'Auto test', autoTesting: 'Testing…', autoLocked: 'Auto test in progress',
			autoDoneKeep: 'Test finished — keeping the current node', autoSwitched: 'Switched to {name}', autoFailed: 'Auto test did not complete — please retry',
			autoUnavailable: 'Auto-test script not found', autoRate: 'Testing too often, retry in {s}s',
			autoBtnTitleOn: 'Run test and switch now (same as the ocspeed page) · scheduled auto test on: every {n} min',
			autoBtnTitleOff: 'Run test and switch now (same as the ocspeed page) · scheduled auto test off',
			schedTitle: 'Scheduled auto test', schedOn: 'On · every {n} min', schedOff: 'Off', schedLoading: 'Loading…',
			schedSync: 'Synced with auto test', schedTarget: 'target {g}',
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
			autoBlockedNote: 'Excluded from auto test (manual switch and latency test still work)',
			updatedAt: 'Updated {t}', updatedNever: 'Not updated yet', updatedLoading: 'Loading…',
			noNodes: 'No nodes to show in this group', nodeLoading: 'Loading nodes…',
			other: 'Unknown region', otherSub: 'No region found in the name',
			nodesUnit: 'nodes', regionsUnit: 'regions', best: 'best', clusterHint: 'Click to zoom in', clickRegion: 'Click to focus in the list',
			switchNode: 'Switch to this node', testNode: 'Test latency',
			retry: 'Retry', loading: 'Connecting to OpenClash…',
			origin: 'Origin', originTitle: 'Real public IP location', originHint: 'Click to re-detect public IP location', originIpLoading: 'Detecting public IP…', originLocating: 'Locating public IP…', legendExit: 'Exit', legendNormal: 'OK/group', legendSlow: 'Slow', legendVerySlow: 'Poor', originIpToast: 'Public IP: {ip} ({place})', originDetectFail: 'Public IP lookup failed, try again later', globeHint: 'Drag to rotate · Scroll to zoom · Click a region to focus', globeHintTouch: 'Drag to rotate · Pinch to zoom · Tap a region', legendNormalTip: 'Latency <300ms (incl. clusters)', legendSlowTip: 'Latency 300–600ms', legendVerySlowTip: 'Latency >600ms', legendExitTip: 'Current exit; halo follows latency', searchPh: 'Search nodes or regions…', searchAria: 'Search nodes or regions', sortBest: 'Fastest first', sortBestTitle: 'Sort by lowest latency', sortDefaultTitle: 'Restore default order', expandAll: 'Expand all', collapseAll: 'Collapse all', clearSearch: 'Clear search', noMatch: 'No matching nodes found', drawerMatchCnt: '{n} matches', zoomIn: 'Zoom in', zoomOut: 'Zoom out', resetView: 'Reset view',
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
			matrixSub: '{n} available nodes × {s} services · sorted by AI median latency · probed {t}',
			close: 'Close', matrixFootCur: 'Current exit', matrixFootAvail: 'Available node', matrixFootScroll: '{n} rows · sticky header · click a row to switch',
			matrixColNode: 'Node', legendTimeout: 'Timeout / unreachable',
			matrixLoading: 'Loading matrix…', matrixEmptyTitle: 'No matrix data',
			matrixEmptySub: 'Node × service latency appears once the media probe is ready.',
			mediaLoadingTitle: 'Loading media probe data…', mediaLoadingSub: 'The first read may take a few seconds.',
			mediaErrTitle: 'Failed to read media probe', mediaRetry: 'Retry',
			mediaEmptyTitle: 'No media probe data yet', mediaEmptySub: 'Once ocspeed completes a media probe, per-site reachability delays appear here.',
			mediaRefreshFail: 'Refresh failed — showing the previous probe result',
			mediaProbeAt: 'Probed {t}', mediaRefreshTitle: 'Reload saved ocspeed probe results (does not run a new test)', clickSwitchTip: 'Click to switch to this node', mediaRetest: 'Re-test', mediaRetestTitle: 'Re-test latency to the streaming/AI sites and refresh results without switching nodes (~20–30s)', empty: 'No available nodes',
			tabAdvanced: 'Advanced', advancedTitle: 'Advanced',
			advSubtitle: 'OpenClash runtime & traffic capture settings · restart-required items briefly interrupt the network',
			advRunOn: 'Running', advRunOff: 'Stopped', advRefresh: 'Refresh',
			advModeTitle: 'Proxy mode', advModeDesc: 'Rule: follow routing rules; Global: proxy all traffic; Direct: no proxying. Applied live and saved to config.',
			advModeRule: 'Rule', advModeGlobal: 'Global', advModeDirect: 'Direct',
			advModeChanged: 'Proxy mode switched to {name}', advModePending: '{name} saved; it takes effect after OpenClash restarts or starts next time',
			advChinaTitle: 'China IP route', advChinaDesc: 'Bypass the proxy for the selected region to cut latency and proxy load; requires an OpenClash restart.',
			advChina0: 'Off', advChina1: 'Bypass Mainland China', advChina2: 'Bypass Overseas',
			advTunTitle: 'TUN mode', advTunDesc: 'Capture traffic through a TUN device (UDP / ICMP included) for transparent global proxying; requires a restart.',
			advTunBadge: 'Restart required', advStack: 'stack: {s}',
			advTrafficTitle: 'Traffic & DNS options', advRouterSelf: 'Router-self proxy', advRouterSelfDesc: 'Route the router\'s own traffic through the proxy (rule mode only)',
			advUdp: 'UDP proxy', advUdpDesc: 'Forward UDP traffic (nodes must support it; handled by TUN in TUN mode)',
			advQuic: 'Block QUIC', advQuicDesc: 'Reject UDP/443 so QUIC does not bypass proxy rules',
			advIpv6: 'IPv6 proxy', advIpv6Desc: 'Proxy IPv6 traffic (client gateway and DNS must point at the router)',
			advRestartNote: 'Items marked “Restart required” restart OpenClash after saving; the network may drop for about 10–30 seconds.',
			advApply: 'Save & apply', advApplyN: 'Save & apply ({n})', advDiscard: 'Discard changes', advApplying: 'Restarting & applying…',
			advApplyingTitle: 'Restarting OpenClash and applying settings…', advApplyingSub: 'Watching for service recovery; this usually takes 10–30 seconds',
			advNoChange: 'Nothing to apply', advAppliedOk: 'Advanced settings applied', advApplyPending: 'Settings saved; they take effect the next time OpenClash starts',
			advApplyTimeout: 'Timed out waiting for OpenClash to recover; refresh the status manually', advApplyFail: 'Failed to apply advanced settings, please retry',
			advAutoBusy: 'Auto test is running — apply settings after it finishes', advRate: 'Too many requests, retry in {s}s', advBadRequest: 'Invalid setting value — nothing was applied', advUnavailable: 'Cannot write OpenClash config in this environment',
			advLoading: 'Loading OpenClash settings…', advEmpty: 'OpenClash settings are not available right now', advRetry: 'Retry', advDirty: 'Pending'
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
		table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 4v16"/>',
		search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/>',
		sort: '<path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4"/>',
		sliders: '<path d="M4 7h7M16 7h4M4 17h4M13 17h7"/><circle cx="13.5" cy="7" r="2.2"/><circle cx="10.5" cy="17" r="2.2"/>'
	};

	function icon(name, size, cls) {
		var px = size || 16;
		return '<svg class="oce-svg' + (cls ? ' ' + cls : '') + '" width="' + px + '" height="' + px + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
	}

	var MONO = {
		'YouTube': '<span class="mono yt"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 180"><path fill="red" d="M250.346 28.075A32.18 32.18 0 0 0 227.69 5.418C207.824 0 127.87 0 127.87 0S47.912.164 28.046 5.582A32.18 32.18 0 0 0 5.39 28.24c-6.009 35.298-8.34 89.084.165 122.97a32.18 32.18 0 0 0 22.656 22.657c19.866 5.418 99.822 5.418 99.822 5.418s79.955 0 99.82-5.418a32.18 32.18 0 0 0 22.657-22.657c6.338-35.348 8.291-89.1-.164-123.134"/><path fill="#fff" d="m102.421 128.06l66.328-38.418l-66.328-38.418z"/></svg></span>',
		'Netflix': '<span class="mono nf"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><defs><path id="SVG8fYEGcDn" fill="#b1060f" stroke="#000" d="m141.676 41.275l-.067 38.361l-.068 38.361l-3.156-8.905l-.006-.017l-4.078 85.402c4.01 11.324 6.158 17.369 6.182 17.393c.031.032 2.317.17 5.078.307c8.366.415 18.734 1.304 26.599 2.282c1.821.226 3.388.342 3.483.257c.094-.084.145-39.143.114-86.797l-.058-86.644zm-61.538-.115v86.732c0 47.703.047 86.779.104 86.836s3.011-.222 6.565-.62c3.553-.398 8.465-.893 10.914-1.1c3.756-.317 14.97-1.038 16.268-1.046c.378-.002.402-1.95.457-36.735l.058-36.734l2.713 7.677l.96 2.713l4.077-85.381l-1.401-3.96a32066 32066 0 0 0-6.283-17.754l-.225-.628z"/><path id="SVGk3mpMeLQ" fill="url(#SVG4ILQC65E)" d="M80.138 41.16v48.685l34.296 90.976c.004-2.085.008-3.211.012-5.594l.058-36.734l2.713 7.677c15.104 42.738 23.218 65.652 23.266 65.7c.031.032 2.317.17 5.078.307c8.366.415 18.734 1.304 26.599 2.282c1.821.226 3.388.342 3.483.257c.064-.058.107-19.21.118-46.227l-34.136-98.14l-.016 9.287l-.068 38.361l-3.156-8.905c-3.084-8.701-5.143-14.52-17.532-49.55a32066 32066 0 0 0-6.283-17.754l-.225-.628z"/><path id="SVGVthXec6c" fill="#e50914" d="m80.139 41.16l34.365 97.377v-.044l2.713 7.677c15.104 42.738 23.218 65.652 23.266 65.7c.031.032 2.317.17 5.078.307c8.366.415 18.734 1.304 26.599 2.282c1.812.225 3.37.34 3.48.258l-34.1-96.737v.017l-3.156-8.905c-3.084-8.701-5.143-14.52-17.532-49.55c-3.332-9.42-6.159-17.408-6.283-17.754l-.225-.628z"/><radialGradient id="SVG4ILQC65E" cx="48.34%" cy="49.419%" r="70.438%" fx="48.34%" fy="49.419%" gradientTransform="matrix(1 0 0 .55088 0 .222)"><stop offset="0%"/><stop offset="100%" stop-opacity="0"/></radialGradient></defs><path d="M0 0h255.904v255.904H0z"/><use href="#SVG8fYEGcDn" stroke-width="2.956"/><use href="#SVGk3mpMeLQ"/><use href="#SVGVthXec6c"/><use href="#SVG8fYEGcDn" stroke-width="2.956"/><use href="#SVGk3mpMeLQ"/><use href="#SVGVthXec6c"/></svg></span>',
		'Disney+': '<span class="mono dp"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1041 565"><path fill="#01147c" d="M735.8 365.7c-14.4 3.3-52.3 5.2-52.3 5.2l-4.8 15s18.9-1.6 32.7-.2c0 0 4.5-.5 5 5.1c.2 5.2-.4 10.8-.4 10.8s-.3 3.4-5.1 4.2c-5.2.9-40.8 2.2-40.8 2.2l-5.8 19.5s-2.1 4.5 2.7 3.2c4.5-1.2 41.8-8.2 46.7-7.2c5.2 1.3 11 8.2 9.3 14.6c-2 7.8-39.2 31.6-61.9 29.9c0 0-11.9.8-22-15.3c-9.4-15.3 3.6-44.4 3.6-44.4s-5.9-13.6-1.6-18.1c0 0 2.6-2.3 10-2.9l9.1-18.9s-10.4.7-16.6-6.9c-5.8-7.3-6.2-10.6-1.8-12.6c4.7-2.3 48-10.2 77.8-9.2c0 0 10.4-1 19.3 17c-.1 0 4.3 7.3-3.1 9m-112.1 72.6c-3.8 9-13.9 18.6-26.4 12.6c-12.4-6-32.1-46.3-32.1-46.3s-7.5-15-8.9-14.7c0 0-1.6-2.9-2.6 13.5s.2 48.3-6.3 53.3c-6.2 5-13.7 3-17.6-2.9c-3.5-5.8-5-19.6-3.1-43.8c2.3-24.2 7.9-50 15.1-58.1c7.2-8 13-2.2 15.2-.1c0 0 9.6 8.7 25.5 34.3l2.8 4.7s14.4 24.2 15.9 24.1c0 0 1.2 1.1 2.2.3c1.5-.4.9-8.2.9-8.2s-3-26.3-16.1-70.9c0 0-2-5.6-.6-10.8c1.3-5.3 6.6-2.8 6.6-2.8s20.4 10.2 30.2 43.4c9.7 33.5 3.1 63.4-.7 72.4M523.5 353c-1.7 3.4-2.7 8.3-11.3 9.6c0 0-82.3 5.6-86.2 11.4c0 0-2.9 3.4 1.6 4.4c4.5.9 23.1 3.4 32.1 3.9c9.6.1 42 .4 53.6 14.9c0 0 6.9 6.9 6.6 22.5c-.3 16-3.1 21.6-9.3 27.4c-6.5 5.4-62.3 30.4-98.3-8c0 0-16.6-18.5 5.7-32.5c0 0 16.1-9.7 57 1.7c0 0 12.4 4.5 11.8 9c-.7 4.8-10.2 9.9-24 9.6c-13.4-.4-23.2-6.8-21.3-5.8c1.8.7-14.4-7.8-19.4-2c-5 5.3-3.8 8.6 1.1 11.9c12.5 7.1 60.8 4.6 75.2-11.4c0 0 5.7-6.5-3-11.8c-8.7-5-33.6-8-43.3-8.5c-9.3-.5-43.9.1-48.9-9.1c0 0-5-6.2.5-23.8c5.8-18.4 46.1-25.5 63.5-27.1c0 0 47.9-1.7 56.7 8.1c-.1 0 1.1 2.3-.4 5.6m-136 107.9c-5.8 4.3-18.1 2.4-21.6-2.4c-3.5-4.3-4.7-21.4-4-48.2c.7-27.1 1.3-60.7 7.1-66c6.2-5.4 10-.7 12.4 3c2.6 3.6 5.7 7.6 6.4 16.1c.6 8.5 2.6 53.1 2.6 53.1s2.6 40.2-2.9 44.4M400 317.1c-16.9 5.6-28.5 3.7-38.3-.5c-4.3 7.5-6.8 9.8-10.1 10.3c-4.8.5-9.1-7.2-9.9-9.7c-.8-1.9-3.1-5.1-.3-12.7c-9.6-8.6-10.3-20.2-8.7-28c2.4-9 18.6-43.2 67.9-47.2c0 0 24.1-1.8 28.2 11.1h.7s23.4.1 22.9 20.9c-.3 20.9-26 46.9-52.4 55.8m-46-46.3c-5 8-5.2 12.8-2.9 16.1c5.7-8.7 16.1-22.4 31.4-32.8c-11.8 1-21.7 6.1-28.5 16.7m68.1-13.4c-15.5 2.3-39.5 23.1-50.9 40.1c17.5 3.2 48.4 2 62.1-25.9c-.1 0 6.5-17.3-11.2-14.2m420.8 161.1c-9.3 16.2-35.4 50-70.2 42.1c-11.5 27.9-21.1 56-26.6 98.2c0 0-1.2 8.2-8 5.3c-6.7-2.4-17.9-13.6-20.1-29.1c-2.4-20.4 6.7-54.9 25.2-94.4c-5.4-8.8-9.1-21.4-5.9-39.3c0 0 4.7-33.2 38-63.2c0 0 4-3.5 6.3-2.4c2.6 1.1 1.4 11.9-.7 17.1s-17 31-17 31s-9.3 17.4-6.7 31.1c17.5-26.9 57.3-81.2 82-64.1c8.3 5.9 12.1 18.8 12.1 32.7c-.1 12.3-3 25.3-8.4 35m-7.2-42.6s-1.4-10.7-11.8 1.1c-9 9.9-25.2 28.6-38.3 53.9c13.7-1.5 26.9-9 30.9-12.8c6.5-5.8 21.6-21.4 19.2-42.2m-485.5 13.6c-1.9 24.2-11.2 64.9-77.1 85c-43.5 13.1-84.6 6.8-107 1.1c-.5 8.9-1.5 12.7-2.9 14.2c-1.9 1.9-16.1 10.1-23.9-1.5c-3.5-5.5-5.3-15.5-6.3-24.4c-50.4-23.2-73.6-56.6-74.5-58.1c-1.1-1.1-12.6-13.1-1.1-27.8c10.8-13.3 46.1-26.6 77.9-32c1.1-27.2 4.3-47.7 8.1-57.1c4.6-10.9 10.4-1.1 15.4 6.3c4.2 5.5 6.7 29.2 6.9 48.1c20.8-1 33.1.5 56.3 4.7c30.2 5.5 50.4 20.9 48.6 38.4c-1.3 17.2-17.1 24.3-23.1 24.8c-6.3.5-16.1-4-16.1-4c-6.7-3.2-.5-6 7.6-9.5c8.8-4.3 6.8-8.7 6.8-8.7c-3.3-9.6-42.5-16.3-81.5-16.3c-.2 21.5.9 57.2 1.4 78c27.3 5.2 47.7 4.2 47.7 4.2s99.6-2.8 102.6-66.4c3.1-63.7-99.3-124.8-175-144.2c-75.6-19.8-118.4-6-122.1-4.1c-4 2-.3 2.6-.3 2.6s4.1.6 11.2 3c7.5 2.4 1.7 6.3 1.7 6.3c-12.9 4.1-27.4 1.5-30.2-4.4s1.9-11.2 7.3-18.8c5.4-8 11.3-7.7 11.3-7.7c93.5-32.4 207.4 26.2 207.4 26.2C334 301.5 352.2 364.9 350.2 389.5M68 386.2c-10.6 5.2-3.3 12.7-3.3 12.7c19.9 21.4 44.4 34.8 67.7 43.1c2.7-36.9 2.3-49.9 2.6-68.5c-36.4 2.5-57.4 8.3-67 12.7m972.9-7.6v13.2c0 2.9-2.3 5.2-5.2 5.2h-62.9c0 3.3.1 6.2.1 8.9c0 19.5-.8 35.4-2.7 53.3c-.3 2.7-2.5 4.7-5.1 4.7h-13.6c-1.4 0-2.7-.6-3.6-1.6s-1.4-2.4-1.2-3.8c1.9-17.8 2.8-33.5 2.8-52.6c0-2.8 0-5.7-.1-8.9h-62.2c-2.9 0-5.2-2.3-5.2-5.2v-13.2c0-2.9 2.3-5.2 5.2-5.2h61.3c-1.3-21.5-3.9-42.2-8.1-63.2c-.2-1.3.1-2.6.9-3.6s2-1.6 3.3-1.6h14.7c2.3 0 4.2 1.6 4.7 3.9c4.1 21.7 6.7 42.8 8 64.5h63.7c2.8 0 5.2 2.4 5.2 5.2"/><path fill="none" d="M200.2 204.3h-.1m-.7.1c-.3 0-.6-.1-.9-.1c.3.1.6.1.9.1h.3zm0 0c-.3 0-.6-.1-.9-.1c.3.1.6.1.9.1h.3z"/><defs><radialGradient id="SVGl3Qn8dKf" cx="942.524" cy="279.896" r="760.124" fx="942.524" fy="279.896" gradientUnits="userSpaceOnUse"><stop offset=".007" stop-color="#021192"/><stop offset=".03" stop-color="#021096"/><stop offset=".057" stop-color="#010cb4"/><stop offset=".084" stop-color="#0008ce"/><stop offset=".111" stop-color="#0006d7"/><stop offset=".138" stop-color="#0004e1"/><stop offset=".165" stop-color="#0001fa"/><stop offset=".191" stop-color="#0000fe"/><stop offset=".216" stop-color="#0f1eff"/><stop offset="1" stop-color="#0ff" stop-opacity="0"/></radialGradient></defs><path fill="url(#SVGl3Qn8dKf)" d="M955.3 273.9c-32.5-79.9-87.4-148-158.8-197C723.4 26.8 637.7.3 548.7.3C401.5.3 264.9 73.4 183.4 195.9c-.9 1.3-1.1 3-.6 4.5c.5 1.6 1.7 2.7 3.2 3.2l11.4 3.9c.7.2 1.4.3 2 .3c2.1 0 4.1-1.1 5.3-2.8c37.4-55 88-100.7 146.4-132.3c60.3-32.6 128.6-49.9 197.5-49.9c83.3 0 163.6 24.6 232.4 71c67.1 45.3 119.2 108.6 150.7 182.9c.9 2.2 3.1 3.7 5.5 3.7h13.6c1.6 0 3.1-.8 3.9-2.1c1-1.3 1.2-2.9.6-4.4m-755.9-69.5c-.3 0-.6-.1-.9-.2c.3.1.6.2.9.2h.2zm735 74.2c.3.2.6.4.9.5c-.3-.2-.6-.3-.9-.5"/></svg></span>',
		'Gemini': '<span class="mono gm"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><radialGradient id="SVGcOLrjc8O" cx="-80.789" cy="2.985" r="32" gradientTransform="rotate(18.683 -57.47 4644.045)scale(17.03 136.42101)" gradientUnits="userSpaceOnUse"><stop offset=".067" stop-color="#9168c0"/><stop offset=".343" stop-color="#5684d1"/><stop offset=".672" stop-color="#1ba1e3"/></radialGradient><path fill="url(#SVGcOLrjc8O)" d="M512 256.5c-137.5 8.4-247.1 118-255.5 255.5h-1C247.1 374.5 137.5 264.9 0 256.5v-1c137.5-8.4 247.1-118 255.5-255.5h1c8.4 137.5 118 247.1 255.5 255.5z"/></svg></span>',
		'ChatGPT': '<span class="mono gpt"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="#74aa9c" d="M.1 122.9C.1 55 55.1 0 123 0h265.9c67.9 0 122.9 55 122.9 122.9V512H123C55.1 512 .1 457 .1 389.1z"/><path fill="#fff" d="m421 220.7l-.1-.1c8.5-26.2 5.4-54.8-8.4-78.5c-21.1-36.5-63.3-55.4-104.5-46.7l-.1.1c-18.4-20.5-44.7-32.1-72.2-32c-42.2 0-79.6 27.1-92.6 67.1v.2c-26.9 5.7-50.1 22.7-63.8 46.6c-21.2 36.4-16.5 82.4 11.7 113.7l.1.1c-8.5 26.2-5.4 54.8 8.4 78.5c21.1 36.5 63.3 55.4 104.5 46.7l.1-.1c18.4 20.5 44.7 32.1 72.2 32c42.2 0 79.6-27.1 92.6-67.1v-.2c26.9-5.7 50.1-22.7 63.8-46.6C453.9 298 449.2 252 421 220.7m-126.9 57.2l-38.1 22l-38.1-22v-44l38.1-22l38.1 22zm96.7-123.4h-.2c8.4 14.6 11.5 31.6 8.7 48.2l-78.7-45.4c-.9-.5-1.8-.9-2.8-1.2c-3.3-1.1-7-.7-10.1 1.2l-89.8 51.9v-37.9l74.2-42.9c7.2-4.2 15-7 23.1-8.5l-.1-.2c29.2-5.4 59.9 7.7 75.7 34.8m-155.2-66l-.1.1c16.9 0 33.1 5.8 46.1 16.5L203 150.6q-1.3.8-2.4 1.8c-2.6 2.3-4.1 5.7-4.1 9.4v103.7l-32.8-18.9v-85.7c0-8.3 1.4-16.5 4.2-24.2l-.2-.1c9.8-28 36.5-48.1 67.9-48.1M100.8 189.8v.2c8.4-14.6 21.6-25.8 37.4-31.7v90.9c0 1 .1 2 .4 3c.7 3.4 2.9 6.4 6.1 8.2l89.8 51.9l-32.8 19l-74.2-42.8c-7.2-4.1-13.6-9.5-18.9-15.8l-.2.2c-19.2-22.7-23.2-55.8-7.6-83.1m20.4 167.4h.2c-8.4-14.6-11.5-31.6-8.7-48.2l78.7 45.4c.9.5 1.8.9 2.8 1.2c3.3 1.1 7 .7 10.1-1.2l89.8-51.9v37.9l-74.2 42.9c-7.2 4.2-15 7-23.1 8.5l.1.2c-29.2 5.5-59.9-7.6-75.7-34.8m155.2 66.1l.1-.1c-16.9 0-33.1-5.8-46.1-16.5l78.7-45.4q1.4-.8 2.4-1.8c2.6-2.3 4.1-5.7 4.1-9.4V246.3l32.8 18.9v85.7c0 8.3-1.4 16.5-4.2 24.2l.2.1c-9.9 28-36.6 48.1-68 48.1M411.2 322v-.2c-8.4 14.6-21.6 25.8-37.4 31.7v-90.9c0-1-.1-2-.4-3c-.7-3.4-2.9-6.4-6.1-8.2l-89.8-51.9l32.8-19l74.2 42.8c7.2 4.1 13.6 9.5 18.9 15.8l.2-.2c19.2 22.7 23.2 55.8 7.6 83.1"/></svg></span>',
		'Claude': '<span class="mono cl"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 257"><path fill="#d97757" d="m50.228 170.321l50.357-28.257l.843-2.463l-.843-1.361h-2.462l-8.426-.518l-28.775-.778l-24.952-1.037l-24.175-1.296l-6.092-1.297L0 125.796l.583-3.759l5.12-3.434l7.324.648l16.202 1.101l24.304 1.685l17.629 1.037l26.118 2.722h4.148l.583-1.685l-1.426-1.037l-1.101-1.037l-25.147-17.045l-27.22-18.017l-14.258-10.37l-7.713-5.25l-3.888-4.925l-1.685-10.758l7-7.713l9.397.649l2.398.648l9.527 7.323l20.35 15.75L94.817 91.9l3.889 3.24l1.555-1.102l.195-.777l-1.75-2.917l-14.453-26.118l-15.425-26.572l-6.87-11.018l-1.814-6.61c-.648-2.723-1.102-4.991-1.102-7.778l7.972-10.823L71.42 0l10.63 1.426l4.472 3.888l6.61 15.101l10.694 23.786l16.591 32.34l4.861 9.592l2.592 8.879l.973 2.722h1.685v-1.556l1.36-18.211l2.528-22.36l2.463-28.776l.843-8.1l4.018-9.722l7.971-5.25l6.222 2.981l5.12 7.324l-.713 4.73l-3.046 19.768l-5.962 30.98l-3.889 20.739h2.268l2.593-2.593l10.499-13.934l17.628-22.036l7.778-8.749l9.073-9.657l5.833-4.601h11.018l8.1 12.055l-3.628 12.443l-11.342 14.388l-9.398 12.184l-13.48 18.147l-8.426 14.518l.778 1.166l2.01-.194l30.46-6.481l16.462-2.982l19.637-3.37l8.88 4.148l.971 4.213l-3.5 8.62l-20.998 5.184l-24.628 4.926l-36.682 8.685l-.454.324l.519.648l16.526 1.555l7.065.389h17.304l32.21 2.398l8.426 5.574l5.055 6.805l-.843 5.184l-12.962 6.611l-17.498-4.148l-40.83-9.721l-14-3.5h-1.944v1.167l11.666 11.406l21.387 19.314l26.767 24.887l1.36 6.157l-3.434 4.86l-3.63-.518l-23.526-17.693l-9.073-7.972l-20.545-17.304h-1.36v1.814l4.73 6.935l25.017 37.59l1.296 11.536l-1.814 3.76l-6.481 2.268l-7.13-1.297l-14.647-20.544l-15.1-23.138l-12.185-20.739l-1.49.843l-7.194 77.448l-3.37 3.953l-7.778 2.981l-6.48-4.925l-3.436-7.972l3.435-15.749l4.148-20.544l3.37-16.333l3.046-20.285l1.815-6.74l-.13-.454l-1.49.194l-15.295 20.999l-23.267 31.433l-18.406 19.702l-4.407 1.75l-7.648-3.954l.713-7.064l4.277-6.286l25.47-32.405l15.36-20.092l9.917-11.6l-.065-1.686h-.583L44.07 198.125l-12.055 1.555l-5.185-4.86l.648-7.972l2.463-2.593l20.35-13.999z"/></svg></span>',
		'Hulu': '<span class="mono hulu"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="#1ce783" d="M113.8 234.7c8.5 6.9 12.7 17.6 12.7 32.3v73.5H86.2v-68.1q0-4.5-3.3-7.8t-7.8-3.3H51.5c-3 0-5.5 1.1-7.6 3.3s-3.2 4.8-3.2 7.8v68.1H0V171.6h40.7v55c.6-.2 2.1-.6 4.5-1.3c2.3-.6 5.4-1 9.2-1h26.1c13.7.1 24.9 3.5 33.3 10.4M242 224.4h40.7v71.2c0 13.4-3.7 24.2-11 32.4c-7.3 8.3-17.2 12.4-29.7 12.4h-40.1c-14 0-25.2-3.9-33.5-11.6c-8.4-7.7-12.6-18.8-12.6-33.2v-71.2h40.7v68.1c0 3 1.1 5.5 3.2 7.6s4.7 3.2 7.6 3.2h23.5c3 0 5.6-1.1 7.8-3.2s3.3-4.7 3.3-7.6zm71.6-52.8h40.7v168.9h-40.7zM512 224.4v71.2c0 13.4-3.7 24.2-11 32.4c-7.3 8.3-17.2 12.4-29.7 12.4h-39.8c-14.2 0-25.5-3.9-33.9-11.6S385 310 385 295.6v-71.2h40.7v68.1c0 3 1.1 5.5 3.2 7.6s4.7 3.2 7.6 3.2h23.9c3 0 5.5-1.1 7.6-3.2s3.2-4.7 3.2-7.6v-68.1z"/></svg></span>',
		'Prime Video': '<span class="mono pv"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="#0779ff" d="M225.3 511.7c-47.4-3.8-84.6-13.6-121.1-32.1c-24.9-12.6-40.9-23.9-58.1-41.3c-13.4-13.5-20.2-22.4-21.5-28.6c-1.1-5 .9-8.1 5.4-8.1c2.9 0 7.7 2.7 15.8 9.1c35.4 27.6 84.9 47.6 139.8 56.5c51.2 8.3 103.2 7.3 156-3.1c17.2-3.4 32.5-7.4 48.1-12.6c11.8-3.9 19.4-7.1 31.4-13c7.9-3.9 10.4-4.8 13-5c3-.2 3.3-.2 4.9 1.6c2.5 2.7 2.4 6.2-.3 10.3c-2.5 3.7-6.9 8.2-13.4 13.4c-33.5 27-87.9 46.3-146.3 52c-10.5 1.1-44.5 1.6-53.7.9m219-31.9c-3.3-2.9-2.8-6.1 2.7-15.1c7.3-12 13.4-26.6 14.9-35.5c1.3-7.5-.6-9.9-8.9-11.3c-7.8-1.4-25.8-.4-37.2 2c-2.1.4-5.9.8-8.4.8c-4.1 0-4.7-.1-5.9-1.3c-.7-.7-1.4-2.3-1.6-3.5c-.3-1.9-.1-2.5 1.5-4.3c2.5-2.9 7.4-6.1 14.1-9.3c11.6-5.5 21.8-7.8 34.9-7.8c16.9 0 30.4 4.1 34.9 10.5c1.7 2.4 1.7 2.6 1.9 10.3c.1 5.8 0 9.3-.7 12.9c-2.2 12-8.4 25.7-15.5 34.6c-4.6 5.7-14.9 15.2-18.6 17c-4.1 2.1-5.8 2.1-8.1 0m-237.9-124c-14-2.7-25.8-16.8-30.5-36.5c-3.2-13.5-3.4-32.9-.5-46.5c3.9-18 12.6-31 24.4-36.5c15-7 30.6-2.7 39.9 11.1c1.5 2.3 3 4 3.3 3.8s.5-10.2.5-25.4c0-24.6 0-25.1 1.1-26.2s1.7-1.1 14.2-1c9.5.1 13.3.4 13.8.9c1.3 1.3 1.5 12.7 1.2 82.5l-.2 69.2l-1.2 1.3c-1.1 1.2-1.5 1.3-11.6 1.3c-5.8 0-10.9-.2-11.4-.3c-1.5-.6-2.4-3-3.7-10.1c-.7-3.8-1.4-6.8-1.6-6.8s-1.1 1.4-2 3.2c-2.4 4.8-9.1 11.1-14.3 13.7c-2.3 1.1-5.6 2.3-7.2 2.6c-3.6.5-10.4.4-14.2-.3m24.5-26.4c9.1-4.4 13.9-19 12.9-38.8c-.9-18-6.2-28.4-15.7-31c-3.1-.8-4.1-.9-6.7-.3c-9 2-14.1 10.2-15.9 25.7c-1.1 9.6-.5 20.9 1.7 28.9c2.2 8.1 5.9 13.3 11.1 15.7c3.2 1.5 9.2 1.4 12.6-.2m99.7 26.3c-5.5-1.2-9.4-2.6-14.1-5.3c-13.4-7.7-22.9-22.6-25.9-40.6c-1.2-7.4-1.2-21.1 0-28.4c2.8-17.3 12.3-32.9 24.9-41c6.6-4.3 17.1-7.3 25.2-7.3c4.7 0 12.4 1.5 17 3.3c11.1 4.3 20.9 14.6 26.5 27.8c3.7 8.8 5.3 17.1 5.4 28.8c.1 7.9 0 8.8-1 9.9c-1.1 1.2-1.2 1.2-33.9 1.2h-32.9v1.9c0 3.4 1.6 10.2 3.3 14.4c2.1 5.1 4.8 8.4 8.6 10.3c3.9 2 10.4 2.1 14.7.2c3.5-1.5 7.5-5.7 8.7-9.1c.5-1.3 1.2-3.4 1.6-4.6c.7-2 1-2.3 2.8-2.4c2.5-.2 22.6 4.2 24.4 5.3c1.8 1.2 1.4 3.7-1.7 10.3s-8.2 13-13.4 16.9c-8.7 6.5-15.8 8.8-28.1 9.1c-5.8 0-9.7-.2-12.1-.7m27.2-72.3c.6-.4.6-1.4-.2-5.4c-1.8-9.8-5.7-16.5-11.1-19c-8.3-3.9-17.6 1.1-21.6 11.5c-1.9 4.8-3.3 12.1-2.6 12.8c.8.7 34.4.8 35.5.1m84 72.2c-13.9-3.2-26.5-13.7-33.9-28.1c-2.4-4.8-5.3-14.4-6.2-20.4c-3.4-23.8 3.4-46.7 17.7-60.4c7.5-7.1 14.2-10.8 23.2-12.6c31.5-6.3 58.6 19.4 60.3 57.3c.7 15.8-3.1 30.9-10.8 42.5c-6.4 9.7-16.5 17.4-27.3 20.8c-5 1.7-17.6 2.1-23 .9m16.9-25.2c5.1-2.6 9-8.8 11.1-17.6c1-4.4 1.2-6.8 1.2-17.7c0-10.1-.2-13.4-1-16.7c-2.9-12.2-7.7-18.5-15.2-20.1c-9.9-2-17.7 5.3-20.6 19.3c-3.5 17-1.4 37.9 4.7 47.2c1.7 2.6 5.7 5.8 8.3 6.7c2.5.7 9 .1 11.5-1.1M40 352.6c-1.1-1.2-1.6-2.8-5.1-15.4c-1.8-6.7-3.7-13.4-5.6-20.1c-2.8-10-5.6-20.1-8.4-30.1c-3.5-12.8-7.1-25.5-10.7-38.3c-1.4-4.8-2.5-9.2-2.5-9.9c0-2.6 1.5-2.9 15.7-2.9c11.9 0 13.3.1 14.4 1c1 .8 1.9 4.1 5.6 20.8c4.4 20 5.9 26.5 7.8 35.2c2.9 12.6 6.1 28 6.1 28.9c0 1.7.9 0 1.6-3.2s2.2-9.9 9.2-41.9c7.4-33.7 8.6-38.6 9.5-39.6c.8-.8 2.8-.9 14.2-1.1c14.2-.2 15.9.1 16.2 2.5c.2 1.1-1.8 8.3-10.3 38.5c-4 14.5-8.1 29.1-12 43.7c-1.9 7.1-3.4 12.3-7.8 27.5c-.6 2.1-1.5 4.1-1.9 4.6c-.7.7-3.3.9-18 .9c-16 0-17.1-.1-18-1.1m87.1-.1l-1.5-1.2l.1-56.6c.1-53.5.2-56.7 1.1-57.6s2.4-1 13.5-1.2c10.5-.1 12.8 0 14.2.7l1.7.9v56.3c0 40.5-.2 56.7-.6 57.7c-.3.8-1.2 1.5-1.8 1.7c-.7.2-6.6.3-13.3.3c-11.2.2-12 .1-13.4-1m8.8-125.5c-5-1.3-9.9-5.9-11.6-10.8c-1.1-3.4-1.2-8.8-.1-12.5c1-3.4 4.9-8 8.3-9.8c3.5-1.8 12.1-2.1 15.7-.5c4.2 1.8 6.8 4.3 8.7 8c1.5 3.1 1.7 3.9 1.7 8.5c0 5.9-1.1 8.8-4.3 12.2c-3.3 3.4-6.8 4.9-12.1 5.2c-2.5.1-5.3-.1-6.3-.3M3.1 198.1c-.8-.2-1.5-.6-2.1-1.1c-.9-.8-1-5.1-1-75.7C0 80 .2 46 .5 45.7c1.1-1.6 3.1-1.9 12.9-1.9c5.5 0 10.4.2 10.9.3c1.4.5 1.9 1.9 3.4 9.3c.8 3.8 1.6 7 1.8 7.2s1.2-1 2.1-2.8c1.9-3.8 7.8-9.9 11.7-12.1c6.7-3.9 14.2-5.4 21.4-4.2c16.9 2.6 28.7 17.1 34 41.7c1.3 6.1 1.6 26.9.6 34.9c-1.9 14.1-7.3 27.2-14.3 34.8c-7.2 7.7-13.6 10.9-22.9 11.4c-6.6.4-10.9-.4-15.9-2.9c-4.5-2.2-9.7-7.1-12.9-12.1c-1.2-1.8-2.3-3.3-2.5-3.3s-.4 10.9-.4 24.2c0 13.6-.2 24.8-.5 25.6c-.8 2.2-3.2 2.6-14.8 2.6c-6.1 0-11.4-.2-12-.3m51.4-60.3c4.1-1.4 8-5.5 10.1-10.8c2.5-5.9 3.6-11.9 3.9-21.2c.6-16.2-3.1-30.1-9.4-35.4c-2-1.7-7.2-3.7-9.6-3.7c-12.1 0-19.9 13.9-19.9 35.4c0 15.3 3.1 26.3 8.9 32.2c4.3 4.1 10.2 5.5 16 3.5m399.8 26.1c-19.3-3.5-34.4-18.5-39.7-39.4c-7.1-28.3.7-58 19.1-72.9c17.4-14 42.4-14 58.4.1c7 6.1 11 12 14.9 21.4c3.2 7.8 4.5 14.5 4.9 25.3c.2 5 .1 9.7 0 10.4c-.8 3.3.9 3.2-34.7 3.2c-17.9 0-32.7.2-32.9.5c-.6 1 1.4 10.9 3.1 15.3c2.2 5.8 6.4 10.3 10.8 11.6c9.5 2.7 18.4-1.5 21.4-10.2c2.1-5.9 2.4-6.3 4.7-6.5c1.7-.1 14.5 2.4 22.3 4.4c3.2.8 3.5 2.4 1.5 7.6c-2.4 6.1-5.3 10.9-9.4 15.3c-9.1 9.7-18.9 13.8-33.8 14.2c-4.4.1-9.1-.1-10.6-.3m26.4-73.8c0-5.6-3.6-16-6.9-19.9c-2.3-2.7-6.7-4.7-10.4-4.6c-5.9 0-10.4 2.8-13.7 8.4c-2.1 3.7-4.5 10.7-5.1 15l-.4 2.8h36.4zM116 160.5l-1.5-1.2v-56.8c0-52.1.1-56.9.9-57.6c1.2-1 20.8-1.4 23.1-.5c1.9.8 2.5 2.1 3.9 9.8c.6 3.4 1.3 6.3 1.5 6.5s1.3-1.3 2.3-3.3c2.4-4.6 8.1-10.6 12-12.6c6.5-3.3 16-4.2 23.3-2.1c4.6 1.3 6.5 2.9 6.5 5.5c0 1.9-3.7 17.5-5.4 22.6c-1.3 3.9-2.1 4.1-7.6 2c-6.5-2.4-9.8-3.3-12.9-3.3c-8.4 0-13.7 4.4-16.4 13.7c-.9 2.9-1 7.4-1.3 40c-.2 29-.5 36.8-1 37.4c-.5.5-3.9.8-13.4.9c-12 .2-12.6.1-14-1m82.5.6c-.6-.3-1.3-.9-1.5-1.3c-.2-.6-.6-102.4-.4-112.7c.1-2.9 1.8-3.2 15.8-3.2c13.8 0 14.1.1 14.4 3.6c.1.9.1 26.5.1 56.8c-.1 54.3-.1 55.2-1.2 56.3s-1.8 1.1-13.5 1.1c-7-.1-13.1-.4-13.7-.6m49-.1c-.7-.3-1.5-1.2-1.8-2c-.3-.9-.5-21.9-.5-57.1c0-47.2.1-55.9.8-56.8c.7-1 1.7-1.1 11.5-1.3c7.2-.1 11.2 0 12.2.5c1.7.7 1.9 1.3 3.9 11.3c.5 2.7 1.1 5 1.3 5.2s1.2-1.4 2.3-3.5c3.5-7 9.3-12.2 16.3-14.7c2.6-1 4.6-1.2 9.7-1.3c6.8-.1 9.6.6 15.3 3.5c3.8 1.9 9.7 7.9 12.2 12.5c1.2 2.1 2.3 3.8 2.5 3.8s1.2-1.2 2.2-2.7c5.2-7.6 12.7-13.6 19.9-15.9c5.7-1.8 14.7-1.8 20 .1c11.4 3.9 18.2 12.4 22.4 28.2c1.2 4.4 1.2 5.7 1.4 46.4c.2 36.1.1 42-.6 43c-.8 1.1-1.6 1.1-13.6 1.3c-12.2.2-12.8.1-14.3-1l-1.5-1.2l-.2-37.8c-.2-37.3-.2-37.9-1.4-41.5c-2.5-7.5-6.6-10.7-13.5-10.8c-7-.1-12 3.7-14.6 11.1c-1.9 5.3-2.2 12-2.2 45.9c0 32.3 0 33.1-1.1 34.2c-1 1-1.9 1.1-13.4 1.1c-12.6 0-14-.2-15-2.2c-.4-.7-.6-12.7-.6-36.1c0-35.1-.2-39.3-2-45c-2.6-8.1-12.5-11.5-20.4-7.2c-5.1 2.8-7.8 8.5-8.8 18.6c-.3 2.9-.5 19.8-.5 37.5v32.2l-1.2 1.1c-1.2 1.1-1.9 1.1-13.3 1.1c-6.7.1-12.7-.2-13.4-.5M206.6 34.9c-4.9-1.5-9.2-5.3-11.3-9.8c-1.8-3.9-1.8-11.1 0-15.1c1.6-3.6 5.1-7.1 8.7-8.7c4-1.8 11.1-1.7 15.2.1c4 1.7 8 6.2 9.3 10.4c1.3 4.3.9 10.2-1 14.4c-1.7 3.7-5.9 7.2-10 8.4c-2.9.9-8.5 1-10.9.3"/></svg></span>',
		'HBO Max': '<span class="mono hbo"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path d="M94.2 151.8H57.9V74.9H0v206.5h57.9v-80.1h36.3v80.1h56V74.9h-56zm312.9-80.3c-57.7 0-87.3 42.5-94.6 59.7c0-25.7-25.3-56.2-55-56.2H162v206.5h89.1c36 0 61.5-31.1 61.6-57.9c8.1 16.8 36.7 58.9 94.4 58.9c57.9 0 104.9-48.1 104.9-105.9c0-59.2-47-105.1-104.9-105.1M243.5 233.3h-28.4v-34.9h28.4c8.3 0 14.8 8.1 14.8 17.4s-6.5 17.4-14.8 17.4zm.2-77.5h-28.4v-34.9h28.4c8.3 0 14.8 8.1 14.8 17.4s-6.5 17.4-14.8 17.4zm37.8 20.7c6.5-.9 17.4-8.3 21.2-13c-1.3 6-1.4 23 0 28.7c-4.3-6.7-14.6-15-21.3-15.7zM407.1 229c-28.9 0-52.6-23.5-52.6-52.6s23.5-52.6 52.6-52.6s52.6 23.5 52.6 52.6s-23.5 52.6-52.6 52.6m0-93.9c-22.8 0-41.2 18.4-41.2 41.2s18.4 41.2 41.2 41.2s41.2-18.4 41.2-41.2s-18.4-41.2-41.2-41.2M149.9 306.2c-16.6 0-34.4 14.3-44.1 23.1c-4.9-15.4-15.7-23.1-35.3-23.1s-30.4 11.2-40.3 19.9v-16.8H.4v130.4h30v-87.3c9.8-8.7 23.9-19.2 34.5-19.2s14.6 9.8 14.6 26v80.3h30v-80.3c0-2.4 0-4.7-.2-6.7c9.8-8.7 24-19.3 34.7-19.3s14.6 9.8 14.6 26v80.3H189v-80.3c0-35.6-9.8-53.2-39.2-53.2zm289.8 66.3c19.9-19 38-40.1 53.3-63.3h-38c-9.2 15.9-20.6 29.6-34.4 43.9c-13.7-14.3-26-28-34.4-43.9h-38c15.4 23.3 33.4 44.5 53.3 63.3c-21.2 19.7-39.8 42.3-56.4 66.9h38c10.3-17.4 22.8-32.2 37.6-47.2c14.8 15 27.3 29.8 37.6 47.2h37.8c-16.6-24.8-35.3-47.2-56.4-66.9m-132-63.3h-.7V325c-11.4-13.2-26-19.3-42.8-19.3c-35.1 0-64 30-64 67.4s29.1 67.4 64 67.4s31.5-6.1 42.8-19.3v18.3h30V309.1h-29.5zm-11.6 91.5c-8 7.8-17.2 11.6-28 11.6s-10.3-1.1-15.4-3.1c-5.1-2.2-9.4-4.9-13-8.5c-7.6-7.4-11.6-16.8-11.6-28s3.8-19.9 11.2-27.5c7.8-8 17.2-11.9 28.2-11.9s20.2 3.8 28 11.4c7.8 7.4 11.6 17.2 11.6 29.3s-3.8 19.3-11.2 26.8h.2z"/></svg></span>',
		'Max': '<span class="mono mx"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="#002be7" d="M80.7 185.9c-14 0-28.2 6.2-46.3 20.2v-16.6H0v133h36.6v-82.7c16-12.6 23.3-16.6 29.3-16.6c7.1 0 11.8 4.4 11.8 15.5v83.8h36.6v-82.9c16-12.4 23.1-16.4 29.3-16.4c7.1 0 11.8 4.4 11.8 15.5v83.8H192v-96.7c0-29.9-17.1-39.9-33.5-39.9c-14 0-28.2 5.8-46.8 20c-6.2-14.9-19.2-20-31-20m185.4 0c-36.4 0-66.5 31.3-66.5 70.1s30.2 70.1 66.5 70.1c18 0 33.5-6.6 45.5-21.1v17.5h34.8v-133h-34.8V207c-12-14.4-27.5-21.1-45.5-21.1m86.7 3.6c15.1 23.5 32.2 44.6 52.1 65.6c-20 21.9-37 44.8-52.1 67.4h44.1c10.4-16.9 22.2-32.2 35.7-46.6c13.3 14.4 24.4 29.7 34.8 46.6H512c-15.3-23.3-31.9-45.5-51.9-67.4c19.7-21.1 36.6-42.8 51.9-65.6h-43.7c-10.9 16.9-22.6 31-35.7 45c-13.3-14-25.1-28.2-35.7-45zm-81.2 27.3c21.7 0 39.2 17.5 39.2 39.2s-17.5 39.2-39.2 39.2s-39.2-17.5-39.2-39.2s17.5-39.2 39.2-39.2m0 8.8c-16.6 0-30.2 13.5-30.2 30.4s13.5 30.4 30.2 30.4s30.2-13.5 30.2-30.4s-13.5-30.4-30.2-30.4"/></svg></span>',
		'Bilibili': '<span class="mono bili"><svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M17.813 4.653h.854c1.51.054 2.769.578 3.773 1.574 1.004.995 1.524 2.249 1.56 3.76v7.36c-.036 1.51-.556 2.769-1.56 3.773s-2.262 1.524-3.773 1.56H5.333c-1.51-.036-2.769-.556-3.773-1.56S.036 18.858 0 17.347v-7.36c.036-1.511.556-2.765 1.56-3.76 1.004-.996 2.262-1.52 3.773-1.574h.774l-1.174-1.12a1.234 1.234 0 0 1-.373-.906c0-.356.124-.658.373-.907l.027-.027c.267-.249.573-.373.92-.373.347 0 .653.124.92.373L9.653 4.44c.071.071.134.142.187.213h4.267a.836.836 0 0 1 .16-.213l2.853-2.747c.267-.249.573-.373.92-.373.347 0 .662.151.929.4.267.249.391.551.391.907 0 .355-.124.657-.373.906zM5.333 7.24c-.746.018-1.373.276-1.88.773-.506.498-.769 1.13-.786 1.894v7.52c.017.764.28 1.395.786 1.893.507.498 1.134.756 1.88.773h13.334c.746-.017 1.373-.275 1.88-.773.506-.498.769-1.129.786-1.893v-7.52c-.017-.765-.28-1.396-.786-1.894-.507-.497-1.134-.755-1.88-.773zM8 11.107c.373 0 .684.124.933.373.25.249.383.569.4.96v1.173c-.017.391-.15.711-.4.96-.249.25-.56.374-.933.374s-.684-.125-.933-.374c-.25-.249-.383-.569-.4-.96V12.44c0-.373.129-.689.386-.947.258-.257.574-.386.947-.386zm8 0c.373 0 .684.124.933.373.25.249.383.569.4.96v1.173c-.017.391-.15.711-.4.96-.249.25-.56.374-.933.374s-.684-.125-.933-.374c-.25-.249-.383-.569-.4-.96V12.44c.017-.391.15-.711.4-.96.249-.249.56-.373.933-.373Z"/></svg></span>',
		'Baidu': '<span class="mono baidu"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="#2319dc" d="M92.2 269.8c55.6-12 48.1-78.5 46.4-93.1c-2.7-22.4-29.1-61.6-64.9-58.5c-45.1 4-51.6 69.1-51.6 69.1c-6.2 30.2 14.5 94.5 70.1 82.5m103.3-111.6c30.7 0 55.5-35.4 55.5-79.1C251 35.3 226.2 0 195.5 0s-55.6 35.3-55.6 79.1c0 43.7 24.9 79.1 55.6 79.1m132.4 5.2c41.1 5.4 67.5-38.5 72.7-71.7c5.4-33.2-21.2-71.8-50.2-78.4c-29.2-6.7-65.6 40-68.9 70.5c-3.9 37.2 5.4 74.3 46.4 79.6m162.9 55.9c0-15.9-13.2-63.8-62.2-63.8c-49.1 0-55.6 45.2-55.6 77.2c0 30.5 2.5 73 63.5 71.7c61-1.4 54.3-69.1 54.3-85.1m-62.2 139.5S365 309.6 327.9 256.5c-50.4-78.4-121.9-46.5-145.7-6.7c-23.8 39.9-60.9 65.1-66.2 71.8c-5.3 6.6-76.8 45.2-60.9 115.6s71.6 69.1 71.6 69.1s41.1 4 88.7-6.6c47.7-10.6 88.8 2.6 88.8 2.6s111.3 37.3 141.7-34.5c30.3-71.7-17.3-109-17.3-109"/><path fill="#fff" d="M205.4 290.3v47.3h-38.5s-38.5 3.2-52 46.9c-4.7 29.2 4.2 46.3 5.7 50c1.6 3.7 14 25 45.3 31.2h72.3V290.8zm-.6 146.7h-29.1s-20.3-1.1-26.5-24.4c-3.2-10.4.5-22.3 2.1-27c1.5-4.7 8.3-15.6 22.3-19.8h31.2zm51-95.2v92.1s1.5 22.9 33.8 31.3h83.2V341.8H337v92.6h-34.3s-11-1.6-13-10.4v-82.7z"/></svg></span>',
		'Perplexity': '<span class="mono pplx"><svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M22.3977 7.0896h-2.3106V.0676l-7.5094 6.3542V.1577h-1.1554v6.1966L4.4904 0v7.0896H1.6023v10.3976h2.8882V24l6.932-6.3591v6.2005h1.1554v-6.0469l6.9318 6.1807v-6.4879h2.8882V7.0896zm-3.4657-4.531v4.531h-5.355l5.355-4.531zm-13.2862.0676 4.8691 4.4634H5.6458V2.6262zM2.7576 16.332V8.245h7.8476l-6.1149 6.1147v1.9723H2.7576zm2.8882 5.0404v-3.8852h.0001v-2.6488l5.7763-5.7764v7.0111l-5.7764 5.2993zm12.7086.0248-5.7766-5.1509V9.0618l5.7766 5.7766v6.5588zm2.8882-5.0652h-1.733v-1.9723L13.3948 8.245h7.8478v8.087z"/></svg></span>',
		'Grok': '<span class="mono grok"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path d="M197.7 325.7L368 199.9c8.3-6.2 20.3-3.8 24.2 5.8c20.9 50.5 11.6 111.2-30.1 152.9c-41.6 41.7-99.6 50.8-152.5 30l-57.8 26.8c83 56.8 183.7 42.7 246.7-20.3c49.9-50 65.4-118.1 50.9-179.6l.1.1c-21-90.3 5.2-126.4 58.7-200.2c1.3-1.7 2.5-3.5 3.8-5.3l-70.4 70.5v-.2zm-35.1 30.6c-59.5-57-49.3-145.1 1.5-195.9c37.6-37.6 99.1-53 152.9-30.4l57.7-26.7c-10.4-7.5-23.7-15.6-39-21.3c-69.1-28.5-151.9-14.3-208.1 41.9c-54 54.1-71 137.3-41.9 208.3c21.8 53.1-13.9 90.6-49.9 128.5c-12.7 13.4-25.5 26.8-35.8 41.1z"/></svg></span>',
		'Copilot': '<span class="mono cop"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><radialGradient id="SVGrfvIvTJf" cx="-821.065" cy="-114.135" r="11.637" gradientTransform="rotate(230.696 -6403.162 -4285.16)scale(17.3033 16.2706)" gradientUnits="userSpaceOnUse"><stop offset=".096" stop-color="#00aeff"/><stop offset=".773" stop-color="#2253ce"/><stop offset="1" stop-color="#0736c4"/></radialGradient><path fill="url(#SVGrfvIvTJf)" d="M374 62c-6.7-22.9-27.8-38.7-51.7-38.7h-15.7c-26 0-48.3 18.6-53 44.2l-26.9 146.8l6.7-22.9c6.7-23 27.8-38.8 51.7-38.8h91.4l38.3 14.9l36.9-14.9H441c-23.9 0-45-15.8-51.7-38.7z"/><radialGradient id="SVGQ4Ak7cAr" cx="-682.504" cy="-157.15" r="11.637" gradientTransform="rotate(51.84 -8280.751 10297.964)scale(15.9912 15.5119)" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffb657"/><stop offset=".634" stop-color="#ff5f3d"/><stop offset=".923" stop-color="#c02b3c"/></radialGradient><path fill="url(#SVGQ4Ak7cAr)" d="M143.5 449.8c6.7 23 27.8 38.9 51.8 38.9h33.4c29.2 0 53.1-23.3 53.9-52.5l3.6-141.5l-7.6 26c-6.7 23-27.8 38.7-51.7 38.7h-92.2l-32.9-17.8l-35.6 17.8h10.6c24 0 45.1 15.9 51.8 38.9z"/><linearGradient id="SVGynN9ibse" x1="151.5" x2="178.1" y1="61.5" y2="369.5" gradientUnits="userSpaceOnUse"><stop offset=".156" stop-color="#0d91e1"/><stop offset=".487" stop-color="#52b471"/><stop offset=".652" stop-color="#98bd42"/><stop offset=".937" stop-color="#ffc800"/></linearGradient><path fill="url(#SVGynN9ibse)" d="M320 23.3H133.4C80 23.3 48 93.7 26.7 164.2C1.4 247.7-31.6 359.4 64 359.4h80.6c24.1 0 45.2-15.9 51.8-39.1c14-49 38.6-134.5 57.9-199.6c9.8-33.1 18-61.5 30.5-79.2c7.1-9.9 18.8-18.2 35.2-18.2"/><linearGradient id="SVGKZ7IKcHs" x1="154.1" x2="168.7" y1="22.9" y2="358.9" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#3dcbff"/><stop offset=".247" stop-color="#0588f7" stop-opacity="0"/></linearGradient><path fill="url(#SVGKZ7IKcHs)" d="M320 23.3H133.4C80 23.3 48 93.7 26.7 164.2C1.4 247.7-31.6 359.4 64 359.4h80.6c24.1 0 45.2-15.9 51.8-39.1c14-49 38.6-134.5 57.9-199.6c9.8-33.1 18-61.5 30.5-79.2c7.1-9.9 18.8-18.2 35.2-18.2"/><radialGradient id="SVG5c3PqmHi" cx="-749.029" cy="-171.779" r="11.637" gradientTransform="rotate(109.274 -16993.391 6475.35)scale(38.3873 45.9867)" gradientUnits="userSpaceOnUse"><stop offset=".066" stop-color="#8c48ff"/><stop offset=".5" stop-color="#f2598a"/><stop offset=".896" stop-color="#ffb152"/></radialGradient><path fill="url(#SVG5c3PqmHi)" d="M192 488.7h186.7c53.3 0 85.3-70.5 106.7-141c25.3-83.5 58.3-195.2-37.3-195.2h-80.6c-24.1 0-45.2 15.9-51.8 39.1c-14 49-38.6 134.6-57.9 199.7c-9.8 33.1-18 61.5-30.5 79.2c-7.2 9.9-18.9 18.2-35.3 18.2"/><linearGradient id="SVGFmvoKelX" x1="352.5" x2="352.3" y1="131.8" y2="223.3" gradientUnits="userSpaceOnUse"><stop offset=".058" stop-color="#f8adfa"/><stop offset=".708" stop-color="#a86edd" stop-opacity="0"/></linearGradient><path fill="url(#SVGFmvoKelX)" d="M192 488.7h186.7c53.3 0 85.3-70.5 106.7-141c25.3-83.5 58.3-195.2-37.3-195.2h-80.6c-24.1 0-45.2 15.9-51.8 39.1c-14 49-38.6 134.6-57.9 199.7c-9.8 33.1-18 61.5-30.5 79.2c-7.2 9.9-18.9 18.2-35.3 18.2"/></svg></span>',
		'Apple TV': '<span class="mono atv"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path d="M143.7 167.7c9.6-11.7 14.5-26.7 13.4-41.8c-14.9 1.5-28.5 8.6-38.2 20c-9.8 11-14.6 25.5-13.7 40.1c14.9.3 29.1-6.5 38.5-18.3m12.4 21c-21.3-1.2-39.3 12.2-49.4 12.2S81 189.4 64.2 189.6c-22.4.7-42.6 13.1-53.3 32.7c-22.8 39.7-6 98.6 16.1 130.8c10.9 15.3 23.7 33.6 41 33s22.5-10.7 42.2-10.7s25.5 10.7 42.5 10.3s28.9-15.4 39.7-32c7.6-11.4 13.7-23.7 17.8-36.8c-20.9-9.2-34.4-29.9-34.6-52.8c.3-20.2 10.7-38.9 27.9-49.6c-11.1-15.3-28.5-25-47.4-25.8m136-30.7v43.5h34.7v28.7h-34.7v102.9c0 15.4 6.8 23.2 22.1 23.2c4.2-.1 8.3-.4 12.5-.9v28.9c-6.8 1.1-13.7 1.6-20.5 1.5c-35.9 0-49.8-13.9-49.8-49v-106H229V202h26.5v-44.1zm156.1 226.2h-38.1l-63.9-182.1h37.9L429 348.4h.9l44.9-146.3H512z"/></svg></span>'
	};
	var MONO_ALIAS = {
		'youtube': 'YouTube', 'yt': 'YouTube', '油管': 'YouTube',
		'netflix': 'Netflix',
		'disney+': 'Disney+', 'disney plus': 'Disney+', 'disneyplus': 'Disney+', '迪士尼+': 'Disney+', '迪士尼': 'Disney+',
		'gemini': 'Gemini', 'google gemini': 'Gemini',
		'chatgpt': 'ChatGPT', 'openai': 'ChatGPT', 'gpt': 'ChatGPT',
		'claude': 'Claude', 'anthropic': 'Claude', 'claude ai': 'Claude',
		'hulu': 'Hulu',
		'prime video': 'Prime Video', 'amazon prime video': 'Prime Video', 'primevideo': 'Prime Video', 'amazon': 'Prime Video',
		'hbo max': 'HBO Max', 'hbomax': 'HBO Max', 'hbo': 'HBO Max',
		'max': 'Max', 'max.com': 'Max',
		'bilibili': 'Bilibili', '哔哩哔哩': 'Bilibili', 'b站': 'Bilibili',
		'baidu': 'Baidu', '百度': 'Baidu',
		'perplexity': 'Perplexity', 'perplexity ai': 'Perplexity',
		'grok': 'Grok', 'xai': 'Grok',
		'copilot': 'Copilot', 'microsoft copilot': 'Copilot', 'github copilot': 'Copilot',
		'apple tv': 'Apple TV', 'apple tv+': 'Apple TV', 'appletv': 'Apple TV'
	};
	function mono(name) {
		var raw = String(name == null ? '' : name).trim();
		var key = MONO_ALIAS[raw.toLowerCase()] || MONO_ALIAS[raw] || null;
		if (key && MONO[key]) return MONO[key];
		return '<span class="mono bd">' + esc(raw.slice(0, 2) || '?') + '</span>';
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
		if (delay < 300) return 'ok';
		if (delay <= 600) return 'warn';
		return 'bad';
	}
	function dotCls(delay) {
		var c = delayCls(delay);
		return 'd-' + c;
	}
	function regionMsCls(best) {
		if (best == null) return '';
		if (best < 300) return 'ms-ok';
		if (best <= 600) return 'ms-warn';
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
		drawerQuery: '', drawerSort: storeGet('drawerSort') === 'best' ? 'best' : 'default', _drawerShown: 0,
		switching: false, switchTarget: null, undo: null,
		testing: false, testingNode: null,
		serviceBusy: false, serviceTarget: null, serviceTimer: null,
		view: storeGet('view') === 'media' ? 'media' : (storeGet('view') === 'advanced' ? 'advanced' : 'earth'),
		advDraft: {}, advModeBusy: null, advApplying: false, advApplyAt: 0, advApplyTimer: null,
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
		var curObj = isOnline() ? currentInfo() : null;
		R.globe.setRegions(markers, {
			currentKey: isOnline() ? S.currentRegionKey : null,
			currentDelay: curObj && curObj.delay != null ? curObj.delay : null,
			focusKey: focusKey,
			scanning: scanning,
			scanMode: S.autoBusy ? 'auto' : (S.testing ? 'group' : ''),
			scanPhase: S.autoBusy ? String(o.phase || '') : (S.testing ? 'testing' : ''),
			scanPct: S.autoBusy ? (Number(S.autoPct) || Number(o.pct) || 0) : null,
			testKey: testKey,
			origin: S.originGeo || null,
			originBusy: !!S.originGeoLoading
		});
		R.globe.setActive(!S.collapsed && S.view === 'earth' && !document.hidden);
	}

	function fetchOriginGeo(manual) {
		manual = !!manual;
		if (S.originGeoLoading) return;
		var now = Date.now();
		if (!manual && S.originGeoAt && (now - S.originGeoAt) < (S.originGeo ? 15 * 60 * 1000 : 60 * 1000)) return;
		S.originGeoLoading = true;
		if (manual) {
			showToast(t('originLocating'), { duration: 24000 });
			syncGlobe();
		}
		apiRequest('GET', 'ocspeed-origin?lang=' + encodeURIComponent(LANG) + (manual ? '&force=1' : ''), null, 22000).then(function (res) {
			S.originGeoLoading = false;
			if (res && res.ok === true && typeof res.lon === 'number' && typeof res.lat === 'number') {
				S.originGeo = res;
				S.originGeoAt = Date.now();
				if (manual) showToast(t('originIpToast', { ip: res.ip || '', place: res.place || res.label || '' }), { duration: 4200 });
			} else {
				S.originGeoAt = Date.now();
				if (manual) showToast(t('originDetectFail'), { error: true, duration: 3000 });
			}
			syncGlobe();
		});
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
				onRegionClick: function (key) { focusRegionFromGlobe(key); },
				onOriginClick: function () { fetchOriginGeo(true); }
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
					'<button type="button" class="oce-tab" data-oce="tabAdv" data-act="tab" data-view="advanced" role="tab">' + icon('sliders', 14) + esc(t('tabAdvanced')) + '</button>' +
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
					'<div class="oce-globe-hint">' + esc(t((window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ? 'globeHintTouch' : 'globeHint')) + '</div>' +
					'<div class="oce-globe-legend">' +
						'<span title="' + esc(t('legendExitTip')) + '"><i class="lg-cur"></i>' + esc(t('legendExit')) + '</span>' +
						'<span title="' + esc(t('legendNormalTip')) + '"><i class="lg-ok"></i>' + esc(t('legendNormal')) + '</span>' +
						'<span title="' + esc(t('legendSlowTip')) + '"><i class="lg-warn"></i>' + esc(t('legendSlow')) + '</span>' +
						'<span title="' + esc(t('legendVerySlowTip')) + '"><i class="lg-bad"></i>' + esc(t('legendVerySlow')) + '</span>' +
					'</div>' +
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
					'<div class="oce-drawer-tools" data-oce="drawerTools">' +
						'<div class="oce-search">' + icon('search', 13) +
							'<input type="text" data-oce="drawerSearch" autocomplete="off" spellcheck="false" aria-label="' + esc(t('searchAria')) + '" placeholder="' + esc(t('searchPh')) + '">' +
							'<button type="button" class="oce-search-x" data-act="drawerClearSearch" data-oce="drawerClearBtn" aria-label="' + esc(t('clearSearch')) + '" title="' + esc(t('clearSearch')) + '" hidden>' + icon('x', 12) + '</button>' +
						'</div>' +
						'<button type="button" class="oce-tool-btn" data-act="drawerSort" data-oce="drawerSortBtn" title="' + esc(t('sortBestTitle')) + '">' + icon('sort', 12) + '<span>' + esc(t('sortBest')) + '</span></button>' +
						'<button type="button" class="oce-icon-btn sm oce-tool-toggle" data-act="drawerExpandAll" data-oce="drawerExpandBtn" aria-label="' + esc(t('expandAll')) + '" title="' + esc(t('expandAll')) + '">' + icon('chevron-down', 14) + '</button>' +
					'</div>' +
					'<div class="oce-drawer-body" data-oce="drawerBody"></div>' +
					'<div class="oce-drawer-foot">' + esc(t('drawerFoot')) + '</div>' +
				'</aside>' +
			'</div>' +
			'<div class="oce-media" data-oce="mediaView" hidden></div>' +
			'<div class="oce-adv" data-oce="advView" hidden></div>' +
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
		UI.tabAdv = q('[data-oce="tabAdv"]');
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
		UI.drawerSearch = q('[data-oce="drawerSearch"]');
		UI.drawerClearBtn = q('[data-oce="drawerClearBtn"]');
		UI.drawerSortBtn = q('[data-oce="drawerSortBtn"]');
		UI.drawerExpandBtn = q('[data-oce="drawerExpandBtn"]');
		UI.mediaView = q('[data-oce="mediaView"]');
		UI.advView = q('[data-oce="advView"]');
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
		var short = (online && !S.serviceBusy) ? t('connected') : text;
		return { online: online, cur: cur, cls: cls, text: text, short: short, title: title };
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
		UI.title.textContent = S.view === 'media' ? t('mediaTitle') : (S.view === 'advanced' ? t('advancedTitle') : t('earthTitle'));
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
		var earth = S.view === 'earth';
		var media = S.view === 'media';
		var adv = S.view === 'advanced';
		UI.tabEarth.classList.toggle('oce-on', earth);
		UI.tabMedia.classList.toggle('oce-on', media);
		if (UI.tabAdv) UI.tabAdv.classList.toggle('oce-on', adv);
		UI.tabEarth.setAttribute('aria-selected', earth ? 'true' : 'false');
		UI.tabMedia.setAttribute('aria-selected', media ? 'true' : 'false');
		if (UI.tabAdv) UI.tabAdv.setAttribute('aria-selected', adv ? 'true' : 'false');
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
			'<div class="rail-label">' + esc(t('current')) + '<button type="button" class="' + cs.cls + '" data-act="conn" title="' + esc(cs.title || cs.text) + '"' + (canFocus ? '' : ' disabled') + '><i></i>' + esc(cs.short || cs.text) + '</button></div>' +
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
			'<div class="rail-sched-sub">' + esc(t('schedSync')) + (S.ocs && S.ocs.group ? '<span class="rail-sched-grp">' + esc(t('schedTarget', { g: S.ocs.group })) + '</span>' : '') + '</div></div></div>';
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
		var clickable = !n.current;
		var cls = 'oce-node' + (p.info ? ' is-info' : '') + (clickable ? ' oce-clickable' : '') + (n.current ? ' is-current' : '') +
			(n.block ? ' is-blocked' : '') + (isTesting ? ' oce-testing-row' : '');
		var dot = n.current ? 'd-ok' : dotCls(n.delay);
		var tags = '';
		if (!p.info) {
			if (p.route) tags += '<span class="tag">' + esc(p.route) + '</span>';
			if (p.cat) tags += '<span class="tag">' + esc(p.cat) + '</span>';
			if (p.rate) tags += '<span class="tag">' + esc(p.rate) + '</span>';
		}
		var dcls = delayCls(n.delay);
		var dtext = n.delay != null ? n.delay + ' ms' : '–';
		var ban = n.block ? '<span class="blk-ico" title="' + esc(t('autoBlockedNote')) + '" aria-label="' + esc(t('autoBlockedNote')) + '">' + icon('ban', 12) + '</span>' : '';
		var end = '';
		if (n.current) {
			end = '<span class="end">' + ban + '<span class="delay ' + dcls + '">' + esc(dtext) + '</span>' +
				'<span class="tag green">' + icon('check', 11) + ' ' + esc(t('currentTag')) + '</span></span>';
		} else {
			var lockCls = locked ? ' oce-locked' : '';
			end = '<span class="end">' + ban +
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

	function regionHtml(r, forceOpen, nodes) {
		var open = forceOpen != null ? forceOpen : !!S.open[r.key];
		var ns = nodes || r.nodes;
		var focus = S.regionFocus === r.key;
		var head = '<button type="button" class="oce-region-head" data-act="regionToggle" data-region="' + esc(r.key) + '">' +
			'<span class="oce-region-chevron">' + icon('chevron-right', 14) + '</span>' +
			'<span class="oce-region-name">' + esc(r.name) + '</span>' +
			(r.sub ? '<span class="en">' + esc(r.sub) + '</span>' : '') +
			(r.isCurrent ? '<span class="cur">' + esc(t('connectedTag')) + '</span>' : '') +
			'<span class="metrics">' +
				(r.best != null ? '<span class="' + regionMsCls(r.best) + '">' + r.best + ' ms</span>' : '<span>–</span>') +
				'<span>' + (nodes ? ns.length : r.count) + '</span>' +
			'</span>' +
		'</button>';
		var body = '';
		if (open) body = '<div class="oce-region-body">' + ns.map(nodeRowHtml).join('') + '</div>';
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
		var entries = drawerEntries();
		S._drawerShown = 0;
		for (var i = 0; i < entries.length; i++) S._drawerShown += entries[i].nodes.length;
		if (!entries.length) {
			return '<div class="oce-list"><div class="oce-empty"><div>' + esc(t('noMatch')) + '</div>' +
				'<button type="button" class="oce-tool-btn oce-empty-btn" data-act="drawerClearSearch">' + icon('x', 12) + '<span>' + esc(t('clearSearch')) + '</span></button></div></div>';
		}
		var parts = entries.map(function (e) { return regionHtml(e.r, S.drawerQuery ? true : null, e.nodes); });
		return '<div class="oce-list">' + parts.join('') + '</div>';
	}

	function delaySortVal(v) { return (v == null || !isFinite(v) || v <= 0) ? Infinity : v; }

	function drawerEntries() {
		var q = String(S.drawerQuery || '').trim().toLowerCase();
		var byBest = S.drawerSort === 'best';
		var out = [];
		for (var i = 0; i < S.regions.length; i++) {
			var r = S.regions[i];
			var ns = r.nodes || [];
			if (q) {
				var rText = (String(r.name || '') + ' ' + String(r.sub || '') + ' ' + String(r.key || '')).toLowerCase();
				var regionHit = rText.indexOf(q) !== -1;
				ns = ns.filter(function (n) {
					if (regionHit) return true;
					var sn = (n.parsed && n.parsed.short) ? n.parsed.short : '';
					return String(n.name || '').toLowerCase().indexOf(q) !== -1 || sn.toLowerCase().indexOf(q) !== -1;
				});
			}
			if (q && !ns.length) continue;
			if (byBest) {
				ns = ns.slice().sort(function (a, b) { return delaySortVal(a.delay) - delaySortVal(b.delay); });
			}
			out.push({ r: r, nodes: ns, ord: i });
		}
		if (byBest) {
			out.sort(function (a, b) {
				var va = delaySortVal(a.r.best), vb = delaySortVal(b.r.best);
				if (va !== vb) return va < vb ? -1 : 1;
				return a.ord - b.ord;
			});
		}
		return out;
	}

	function drawerVisibleKeys() {
		return drawerEntries().map(function (e) { return e.r.key; });
	}

	function syncDrawerTools() {
		if (!UI.drawerSearch) return;
		var q = S.drawerQuery || '';
		UI.drawerSearch.placeholder = t('searchPh');
		UI.drawerSearch.setAttribute('aria-label', t('searchAria'));
		if (UI.drawerSearch.value !== q) UI.drawerSearch.value = q;
		if (UI.drawerClearBtn) UI.drawerClearBtn.hidden = !q;
		if (UI.drawerSortBtn) {
			var on = S.drawerSort === 'best';
			UI.drawerSortBtn.classList.toggle('oce-on', on);
			UI.drawerSortBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
			UI.drawerSortBtn.title = on ? t('sortDefaultTitle') : t('sortBestTitle');
		}
		if (UI.drawerExpandBtn) {
			var keys = drawerVisibleKeys();
			var allOpen = keys.length > 0 && keys.every(function (k) { return !!S.open[k]; });
			UI.drawerExpandBtn.innerHTML = icon(allOpen ? 'chevron-up' : 'chevron-down', 14);
			UI.drawerExpandBtn.title = allOpen ? t('collapseAll') : t('expandAll');
			UI.drawerExpandBtn.setAttribute('aria-label', UI.drawerExpandBtn.title);
		}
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
		var oldList = UI.drawerBody.querySelector('.oce-list');
		var scroll = oldList ? oldList.scrollTop : 0;
		UI.drawerBody.innerHTML = ((S.drawerQuery || '').trim() ? '' : currentBlockHtml()) + listHtml();
		UI.drawerCnt.textContent = (S.drawerQuery || '').trim() ? t('drawerMatchCnt', { n: S._drawerShown }) : t('regionsCount', { n: S.regions.length });
		syncDrawerTools();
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
		S.drawerQuery = '';
		if (UI.drawerSearch) UI.drawerSearch.value = '';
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

	function tileHtml(site, d, curName) {
		var name = site && site.name ? String(site.name) : '';
		var isGem = name === 'Gemini';
		var gem = (d && d.gemini && typeof d.gemini === 'object') ? d.gemini : null;
		var h = '<div class="oce-tile lg' + (isGem ? ' gem' : '') + '">';
		h += '<div class="oce-tile-top">' + mono(name) +
			'<div class="tmeta"><div class="sname">' + esc(name) + '</div>' +
			'<div class="shost">' + esc(site && site.host ? site.host : '') + '</div></div>';
		if (isGem && gem) {
			h += '<span class="live' + (gem.ok ? '' : ' is-bad') + '">' + icon('spark', 10) +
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
			var curT = !!(tt && curName && tt.n === curName);
			var pickAttrs = (tt && tt.n) ? ' data-act="mediaPick" data-node="' + esc(tt.n) + '" title="' + esc(tt.n + ' · ' + t('clickSwitchTip')) + '"' : '';
			h += '<div class="toprow' + (tt && tt.n ? ' oce-pick' : '') + (curT ? ' is-current' : '') + '"' + pickAttrs + '><span class="rk">' + (i + 1) + '</span>' +
				'<span class="tn">' + (curT ? '<i class="cur-dot"></i>' : '') + (tt ? esc(shortNode(tt.n)) : '—') + '</span>' +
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

	function tilesHtml(d, curName) {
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
				video.map(function (s) { return tileHtml(s, d, curName); }).join('') + '</div>';
		}
		if (ai.length) {
			h += '<div class="oce-sec-label">' + esc(t('secAI')) + '</div><div class="oce-tiles">' +
				ai.map(function (s) { return tileHtml(s, d, curName); }).join('') + '</div>';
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
				h += '<div class="bar-row oce-pick' + (r.cur ? ' cur' : '') + '" data-act="mediaPick" data-node="' + esc(r.n) + '" title="' + esc(r.n + ' · ' + t('clickSwitchTip')) + '">' +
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
				'<button type="button" class="oce-btn oce-btn-ghost oce-media-refresh' + (S.mediaLoading ? ' oce-spinning' : '') + '" data-act="mediaRefresh" title="' + esc(t('mediaRefreshTitle')) + '">' +
					icon('refresh', 14) + esc(t('refresh')) + '</button>' +
				'<button type="button" class="oce-btn oce-btn-ghost oce-media-retest' + (S.autoBusy ? ' oce-spinning' : '') + '" data-act="mediaRetest" title="' + esc(t('mediaRetestTitle')) + '">' +
					icon('activity', 14) + esc(t('mediaRetest')) + '</button>' +
				'<span class="stamp">' + esc(t('mediaProbeAt', { t: timeStr(d.ts) || '–' })) + '</span>' +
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
		var curNowName = (typeof d.now === 'string' && d.now) ? d.now : '';
		if (!curNowName) rows.forEach(function (r) { if (r && r.cur && !curNowName) curNowName = r.n; });
		h += tilesHtml(d, curNowName);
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
		if (!r.block) rowCls.push('mx-pick');
		var pickTr = r.block ? '' : (' data-act="mediaPick" data-node="' + esc(r.n) + '" title="' + esc(r.n + ' · ' + t('clickSwitchTip')) + '"');
		var h = '<tr' + (rowCls.length ? ' class="' + rowCls.join(' ') + '"' : '') + pickTr + '>' +
			'<td class="nm"><div class="nwrap">' +
				'<span class="flag ' + flag + '"></span>' +
				'<span class="nm-t" title="' + esc(r.n) + '">' + esc(name) + '</span>' +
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
		var h = '<table class="mx"><colgroup><col class="col-n">';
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
			'<div class="sheet-acts">' +
				'<button type="button" class="oce-btn oce-btn-ghost' + (S.autoBusy ? ' oce-spinning' : '') + '" data-act="mediaRetest" title="' + esc(t('mediaRetestTitle')) + '">' + icon('activity', 14) + esc(t('mediaRetest')) + '</button>' +
				matrixCloseBtnHtml() +
			'</div></div>' +
			matrixLegendHtml() +
			'<div class="mx-scroll">' + matrixTableHtml(d, rows.all) + '</div>' +
			'<div class="sheet-foot">' +
				'<span class="dotitem"><span class="oce-dot d-ok"></span>' + esc(t('matrixFootCur')) + '</span>' +
				'<span class="dotitem"><span class="oce-dot d-acc"></span>' + esc(t('matrixFootAvail')) + '</span>' +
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
			if (!actEl) return;
			var act = actEl.getAttribute('data-act');
			if (act === 'closeMatrix') {
				ev.preventDefault();
				closeMatrix();
			} else if (act === 'mediaPick') {
				ev.preventDefault();
				if (S.autoBusy) showToast(t('autoLocked'), { duration: 2500 });
				else doSwitch(actEl.getAttribute('data-node'));
			} else if (act === 'mediaRetest') {
				ev.preventDefault();
				if (S.autoBusy) showToast(t('autoLocked'), { duration: 2500 });
				else startAutoTest(true);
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
		if (S.view === 'media') renderMedia();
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

	function startAutoTest(noSwitch) {
		noSwitch = !!noSwitch;
		if (S.autoBusy) {
			showToast(t('autoLocked'), { duration: 2200 });
			return;
		}
		if (S.autoPosting) return;
		S.autoPosting = true;
		apiRequest('POST', 'ocspeed-run', { mode: noSwitch ? 'test' : 'run' }, 15000).then(function (res) {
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

/* ---------- Advanced view (OpenClash settings) ---------- */

	function advCurrent(key) {
		var a = (S.data && S.data.adv) || {};
		if (key === 'china_ip_route') return String(a.china_ip_route == null ? '0' : a.china_ip_route);
		if (key === 'tun') return !!a.tun;
		return !!a[key];
	}
	function advValue(key) {
		return Object.prototype.hasOwnProperty.call(S.advDraft, key) ? S.advDraft[key] : advCurrent(key);
	}
	function advIsDirty(key) {
		return Object.prototype.hasOwnProperty.call(S.advDraft, key) && S.advDraft[key] !== advCurrent(key);
	}
	function advDirtyPayload() {
		var out = {};
		Object.keys(S.advDraft).forEach(function (k) {
			if (advIsDirty(k)) out[k] = S.advDraft[k];
		});
		return out;
	}
	function advSetDraft(key, val) {
		if (val === advCurrent(key)) delete S.advDraft[key];
		else S.advDraft[key] = val;
	}
	function advError(code, extra) {
		var map = {
			busy: 'advAutoBusy', rate_limited: 'advRate', bad_request: 'advBadRequest',
			unavailable: 'advUnavailable', timeout: 'errTimeout', network: 'errNetwork', commit_failed: 'advApplyFail'
		};
		if (code === 'rate_limited') return t('advRate', { s: (extra && extra.retry_after) || 8 });
		return t(map[code] || 'advApplyFail');
	}
	function advApplyingHtml() {
		return '<div class="adv-applying" role="status" aria-live="polite"><div class="adv-applying-box">' +
			'<span class="oce-spinner"></span><b>' + esc(t('advApplyingTitle')) + '</b><small>' + esc(t('advApplyingSub')) + '</small></div></div>';
	}
	function setAdvMode(val) {
		if (S.advApplying || S.advModeBusy) return;
		if (val !== 'rule' && val !== 'global' && val !== 'direct') return;
		var a = (S.data && S.data.adv) || {};
		if (val === a.proxy_mode) return;
		S.advModeBusy = val;
		renderAdv();
		apiRequest('POST', 'openclash-advanced', { proxy_mode: val }, 15000).then(function (res) {
			S.advModeBusy = null;
			if (res && res.ok === true) {
				if (S.data) {
					if (res.adv) S.data.adv = res.adv;
					if (res.live) S.data.mode = res.proxy_mode;
				}
				renderAdv();
				var nm = t(val === 'global' ? 'advModeGlobal' : (val === 'direct' ? 'advModeDirect' : 'advModeRule'));
				showToast(res.live ? t('advModeChanged', { name: nm }) : t('advModePending', { name: nm }));
			} else {
				renderAdv();
				showToast(advError(res && res.error, res), { error: true });
			}
		});
	}
	function advApplyPoll() {
		if (!S.advApplying) return;
		var elapsed = Date.now() - S.advApplyAt;
		apiRequest('GET', 'openclash?fresh=1', null, 8000).then(function (json) {
			if (!S.advApplying) return;
			var ok = !!(json && json.ok === true && json.running === true);
			if (ok) {
				handleSummary(json);
				refreshUI();
			}
			var el2 = Date.now() - S.advApplyAt;
			if (ok && el2 >= 4200) {
				S.advApplying = false;
				if (S.advApplyTimer) { clearTimeout(S.advApplyTimer); S.advApplyTimer = null; }
				renderAll();
				showToast(t('advAppliedOk'));
				return;
			}
			if (el2 > 75000) {
				S.advApplying = false;
				if (S.advApplyTimer) { clearTimeout(S.advApplyTimer); S.advApplyTimer = null; }
				renderAdv();
				showToast(t('advApplyTimeout'), { error: true });
				fetchSummary(true);
				return;
			}
			S.advApplyTimer = setTimeout(function () { S.advApplyTimer = null; advApplyPoll(); }, 1400);
		});
	}
	function applyAdv() {
		if (S.advApplying) return;
		var payload = advDirtyPayload();
		if (!Object.keys(payload).length) {
			showToast(t('advNoChange'), { duration: 2200 });
			return;
		}
		S.advApplying = true;
		S.advApplyAt = Date.now();
		renderAdv();
		apiRequest('POST', 'openclash-advanced', payload, 20000).then(function (res) {
			if (res && res.ok === true) {
				if (S.data && res.adv) S.data.adv = res.adv;
				S.advDraft = {};
				if (res.restarting) {
					showToast(t('advApplyingTitle'), { duration: 2600 });
					advApplyPoll();
				} else {
					S.advApplying = false;
					renderAdv();
					renderHeader();
					showToast(t('advApplyPending'));
					fetchSummary(true);
				}
			} else {
				S.advApplying = false;
				renderAdv();
				showToast(advError(res && res.error, res), { error: true });
			}
		});
	}
	function onAdvToggle(field) {
		if (S.advApplying) return;
		if (['router_self_proxy', 'enable_udp_proxy', 'disable_udp_quic', 'ipv6_enable', 'tun'].indexOf(field) < 0) return;
		advSetDraft(field, !advValue(field));
		renderAdv();
	}
	function onAdvSeg(field, val) {
		if (S.advApplying || field !== 'china_ip_route') return;
		if (val !== '0' && val !== '1' && val !== '2') return;
		advSetDraft(field, val);
		renderAdv();
	}
	function renderAdv() {
		if (!UI.advView) return;
		var a = S.data && S.data.adv;
		if (!a) {
			if (S.advApplying) { UI.advView.innerHTML = advApplyingHtml(); return; }
			var loading = S.loading || (!S.loaded && !S.offline);
			UI.advView.innerHTML = '<div class="oce-adv-state">' + (loading ? '<span class="oce-spinner"></span>' : icon('ban', 24)) +
				'<div class="st-title">' + esc(loading ? t('advLoading') : t('advEmpty')) + '</div>' +
				(loading ? '' : '<button type="button" class="oce-btn oce-btn-ghost" data-act="advRefresh">' + esc(t('advRetry')) + '</button>') +
				'</div>';
			return;
		}
		var locked = S.advApplying;
		var running = !!(S.data && S.data.ok === true && S.data.running);
		var mode = a.proxy_mode || 'rule';
		var modeLabel = mode === 'global' ? t('advModeGlobal') : (mode === 'direct' ? t('advModeDirect') : t('advModeRule'));
		var enLabel = (a.base_mode === 'redir-host' ? 'Redir-Host' : 'Fake-IP') + (a.tun ? ' · TUN' : '') + (a.tun_mix ? ' Mix' : '');
		var stack = a.stack_type || (a.tun ? 'mixed' : '');
		var h = '<div class="oce-adv-head">' +
				'<div class="adv-chips">' +
					'<span class="adv-chip ' + (running ? 'ok' : 'bad') + '"><i></i>' + esc(running ? t('advRunOn') : t('advRunOff')) + '</span>' +
					'<span class="adv-chip">' + esc(enLabel) + (a.tun ? ' · ' + esc(t('advStack', { s: stack })) : '') + '</span>' +
					'<span class="adv-chip">' + esc(t('advModeTitle')) + ' · ' + esc(modeLabel) + '</span>' +
				'</div>' +
				'<button type="button" class="oce-btn oce-btn-ghost adv-refresh" data-act="advRefresh"' + (locked ? ' aria-disabled="true"' : '') + '>' + icon('refresh', 13) + esc(t('advRefresh')) + '</button>' +
			'</div>' +
			'<div class="adv-sub">' + esc(t('advSubtitle')) + '</div>' +
			'<section class="adv-card adv-card-mode"><div class="adv-card-h"><h4>' + esc(t('advModeTitle')) + '</h4><p>' + esc(t('advModeDesc')) + '</p></div><div class="oce-seg adv-seg-mode">';
		[['rule', 'advModeRule'], ['global', 'advModeGlobal'], ['direct', 'advModeDirect']].forEach(function (m) {
			var on = mode === m[0], busy = S.advModeBusy === m[0];
			h += '<button type="button" class="oce-seg-btn' + (on ? ' oce-on' : '') + '" data-act="advMode" data-value="' + m[0] + '" aria-pressed="' + (on ? 'true' : 'false') + '"' +
				(locked || S.advModeBusy ? ' aria-disabled="true"' : '') + '>' + (busy ? '<span class="oce-spinner sm"></span>' : '') + esc(t(m[1])) + '</button>';
		});
		h += '</div></section><div class="oce-adv-grid">';
		var china = String(advValue('china_ip_route'));
		h += '<section class="adv-card' + (advIsDirty('china_ip_route') ? ' is-dirty' : '') + '"><div class="adv-card-h"><h4>' + esc(t('advChinaTitle')) + '</h4><p>' + esc(t('advChinaDesc')) + '</p></div><div class="oce-seg">';
		[['0', 'advChina0'], ['1', 'advChina1'], ['2', 'advChina2']].forEach(function (o) {
			var on = china === o[0];
			h += '<button type="button" class="oce-seg-btn' + (on ? ' oce-on' : '') + '" data-act="advSeg" data-field="china_ip_route" data-value="' + o[0] + '" aria-pressed="' + (on ? 'true' : 'false') + '"' +
				(locked ? ' aria-disabled="true"' : '') + '>' + esc(t(o[1])) + '</button>';
		});
		h += '</div></section>';
		var tun = !!advValue('tun');
		h += '<section class="adv-card adv-card-tun' + (tun ? ' oce-on' : '') + (advIsDirty('tun') ? ' is-dirty' : '') + '">' +
			'<div class="adv-switch-head"><div class="adv-card-h"><h4>' + esc(t('advTunTitle')) + '</h4><p>' + esc(t('advTunDesc')) + '</p></div>' +
			'<button type="button" class="oce-mini-switch' + (tun ? ' oce-on' : '') + '" data-act="advToggle" data-field="tun" role="switch" aria-checked="' + (tun ? 'true' : 'false') + '" aria-label="' + esc(t('advTunTitle')) + '"' + (locked ? ' aria-disabled="true"' : '') + '><i></i></button></div>' +
			'<div class="adv-tags"><span class="adv-tag warn">' + esc(t('advTunBadge')) + '</span>' + (a.tun && a.stack_type ? '<span class="adv-tag">' + esc(t('advStack', { s: a.stack_type })) + '</span>' : '') + (advIsDirty('tun') ? '<span class="adv-tag dirty">' + esc(t('advDirty')) + '</span>' : '') + '</div>' +
			'</section>';
		var traffic = [
			['router_self_proxy', 'advRouterSelf', 'advRouterSelfDesc'],
			['enable_udp_proxy', 'advUdp', 'advUdpDesc'],
			['disable_udp_quic', 'advQuic', 'advQuicDesc'],
			['ipv6_enable', 'advIpv6', 'advIpv6Desc']
		];
		h += '<section class="adv-card adv-card-traffic"><div class="adv-card-h"><h4>' + esc(t('advTrafficTitle')) + '</h4></div><div class="adv-rows">';
		traffic.forEach(function (row) {
			var on = !!advValue(row[0]);
			h += '<div class="adv-row' + (advIsDirty(row[0]) ? ' is-dirty' : '') + '"><div class="adv-row-txt"><b>' + esc(t(row[1])) + '</b><small>' + esc(t(row[2])) + '</small></div>' +
				'<button type="button" class="oce-mini-switch' + (on ? ' oce-on' : '') + '" data-act="advToggle" data-field="' + row[0] + '" role="switch" aria-checked="' + (on ? 'true' : 'false') + '" aria-label="' + esc(t(row[1])) + '"' + (locked ? ' aria-disabled="true"' : '') + '><i></i></button></div>';
		});
		h += '</div></section></div>';
		var n = Object.keys(advDirtyPayload()).length;
		h += '<div class="adv-footnote">' + icon('clock', 12) + '<span>' + esc(t('advRestartNote')) + '</span></div>' +
			'<div class="adv-bar"><div class="adv-bar-info">' + (n ? '<span class="adv-dirty-pill">' + esc(t('advDirty')) + ' · ' + n + '</span>' : '') + '</div>' +
			'<div class="adv-bar-actions">' +
				'<button type="button" class="oce-btn oce-btn-ghost" data-act="advDiscard"' + (!n || locked ? ' aria-disabled="true"' : '') + '>' + esc(t('advDiscard')) + '</button>' +
				'<button type="button" class="oce-btn oce-btn-primary' + (!n || locked ? ' oce-btn-muted' : '') + '" data-act="advApply" aria-disabled="' + ((!n || locked) ? 'true' : 'false') + '">' +
					(locked ? '<span class="oce-spinner sm"></span>' + esc(t('advApplying')) : (n ? esc(t('advApplyN', { n: n })) : esc(t('advApply')))) +
				'</button>' +
			'</div></div>';
		if (S.advApplying) h += advApplyingHtml();
		UI.advView.innerHTML = h;
	}

/* ---------- State / actions ---------- */

	function syncViewVisibility() {
		var earth = S.view === 'earth';
		var media = S.view === 'media';
		var adv = S.view === 'advanced';
		if (UI.earthView) UI.earthView.hidden = !earth;
		if (UI.mediaView) UI.mediaView.hidden = !media;
		if (UI.advView) UI.advView.hidden = !adv;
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
		if (S.view === 'advanced') renderAdv();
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
		if (S.view === 'advanced') renderAdv();
		syncGlobe();
		settlePendingSwitch();
	}

	function setView(v) {
		v = v === 'media' ? 'media' : (v === 'advanced' ? 'advanced' : 'earth');
		if (S.view === v) {
			if (v === 'media') maybeFetchMedia();
			if (v === 'advanced') fetchSummary(true);
			return;
		}
		S.view = v;
		storeSet('view', v);
		if (v !== 'earth') closeDrawer();
		closeMenu();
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
		} else if (v === 'media') {
			renderMedia();
			maybeFetchMedia();
			syncGlobe();
		} else {
			renderAdv();
			fetchSummary(true);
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
			case 'advRefresh': if (!S.advApplying) fetchSummary(true); break;
			case 'advMode': if (!S.advApplying && !S.advModeBusy) setAdvMode(el.getAttribute('data-value')); break;
			case 'advToggle': onAdvToggle(el.getAttribute('data-field')); break;
			case 'advSeg': onAdvSeg(el.getAttribute('data-field'), el.getAttribute('data-value')); break;
			case 'advApply': applyAdv(); break;
			case 'advDiscard': if (!S.advApplying) { S.advDraft = {}; renderAdv(); } break;
			case 'refreshState': closeMenu(); refreshState(); break;
			case 'tab': setView(el.getAttribute('data-view')); closeMenu(); break;
			case 'group': onGroupClick(el.getAttribute('data-group')); break;
			case 'conn': focusCurrent(); break;
			case 'retry': fetchSummary(true); kickOcs(0); break;
			case 'openDrawer': openDrawer(null); break;
			case 'closeDrawer': closeDrawer(); break;
			case 'drawerSort':
				S.drawerSort = S.drawerSort === 'best' ? 'default' : 'best';
				storeSet('drawerSort', S.drawerSort);
				S.drawerFocusPending = false;
				renderDrawer();
				break;
			case 'drawerExpandAll': {
				var vkeys = drawerVisibleKeys();
				var allOpen = vkeys.length > 0 && vkeys.every(function (k) { return !!S.open[k]; });
				for (var vi = 0; vi < vkeys.length; vi++) S.open[vkeys[vi]] = !allOpen;
				S.drawerFocusPending = false;
				renderDrawer();
				break;
			}
			case 'drawerClearSearch':
				S.drawerQuery = '';
				if (UI.drawerSearch) { UI.drawerSearch.value = ''; UI.drawerSearch.focus(); }
				renderDrawer();
				break;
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
			case 'mediaPick':
				if (S.autoBusy) showToast(t('autoLocked'), { duration: 2500 });
				else doSwitch(el.getAttribute('data-node'));
				break;
			case 'mediaRetest':
				if (S.autoBusy) showToast(t('autoLocked'), { duration: 2500 });
				else startAutoTest(true);
				break;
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
		if (UI.drawerSearch) {
			UI.drawerSearch.addEventListener('input', function () {
				S.drawerQuery = UI.drawerSearch.value || '';
				S.drawerFocusPending = false;
				renderDrawer();
			});
			UI.drawerSearch.addEventListener('keydown', function (ev) {
				if ((ev.key === 'Escape' || ev.key === 'Esc') && (S.drawerQuery || UI.drawerSearch.value)) {
					ev.preventDefault();
					ev.stopPropagation();
					S.drawerQuery = '';
					UI.drawerSearch.value = '';
					renderDrawer();
				}
			});
		}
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
		fetchOriginGeo(false);
		R.regionsP = loadScriptOnce('regions', ROOT + 'openclash-earth/regions.js?v=' + encodeURIComponent(VER)).catch(function () { return null; });
		R.regionsP.then(function () {
			fetchSummary(false);
			kickOcs(0);
			if (S.view === 'media') maybeFetchMedia();
			else if (S.view === 'earth') ensureGlobe();
			else if (S.view === 'advanced') renderAdv();
		});
		setInterval(function () {
			if (document.hidden) return;
			if (!S.collapsed && !S.loading) fetchSummary(false);
			if (S.view === 'media' || S.matrixOpen) maybeFetchMedia();
			fetchOriginGeo(false);
		}, 12000);
	}

	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
	else boot();
})();
