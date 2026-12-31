/*!
 * Carbon — plain-JS LuCI glue for the private 10086 instance.
 * Replaces menu-carbon.js: renders the sidebar / tab bar from the boot menu,
 * mounts the dashboard on Status -> Overview and talks to /cgi-bin/luci/carbon-api.
 * Licensed to the Apache License 2.0.
 */
(function (window, document) {
	'use strict';

	var C = window.Carbon;
	if (!C) return;

	var BOOT = window.CARBON_BOOT || {};
	var API_BASE = '/cgi-bin/luci/carbon-api/';

	var L = {
		env: {
			requestpath: Array.isArray(BOOT.requestpath) ? BOOT.requestpath.slice() : [],
			dispatchpath: Array.isArray(BOOT.dispatchpath) ? BOOT.dispatchpath.slice() : []
		},
		url: function () {
			var segs = [];
			function add(p) {
				if (p == null) return;
				if (Array.isArray(p)) { p.forEach(add); return; }
				String(p).split('/').forEach(function (s) { if (s) segs.push(s); });
			}
			for (var i = 0; i < arguments.length; i++) add(arguments[i]);
			return '/cgi-bin/luci/' + (segs.length ? segs.join('/') : '');
		},
		resolveDefault: function (p, def) {
			return Promise.resolve(p).catch(function () { return def; });
		}
	};

	if (typeof window._ !== 'function') {
		window._ = function (s) { return s; };
	}
	if (!window.L) window.L = L;

	function tr(s) {
		if (typeof window._ !== 'function') return s;
		try { return window._(s); } catch (e) { return s; }
	}

	function E(tag, attrs, children) {
		var el = document.createElement(tag);
		if (attrs) {
			Object.keys(attrs).forEach(function (k) {
				var v = attrs[k];
				if (v == null || v === false) return;
				if (k === 'class') el.className = v;
				else if (k === 'html') el.innerHTML = v;
				else if (k === 'text') el.textContent = v;
				else if (typeof v === 'function') el.addEventListener(k, v);
				else if (v === true) el.setAttribute(k, '');
				else el.setAttribute(k, String(v));
			});
		}
		appendChildren(el, children);
		return el;
	}

	function appendChildren(el, children) {
		if (children == null) return;
		if (Array.isArray(children)) {
			children.forEach(function (c) { appendChildren(el, c); });
			return;
		}
		if (children instanceof Node) el.appendChild(children);
		else el.appendChild(document.createTextNode(String(children)));
	}

	// ------------------------------------------------------------------
	// HTTP / API helpers
	// ------------------------------------------------------------------
	function qs(params) {
		if (!params) return '';
		var parts = [];
		Object.keys(params).forEach(function (k) {
			if (params[k] == null) return;
			parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(String(params[k])));
		});
		return parts.length ? '?' + parts.join('&') : '';
	}

	function makeError(code, status, msg) {
		var err = new Error(msg || code || ('http_' + status));
		err.code = code || ('http_' + status);
		err.status = status || 0;
		return err;
	}

	function apiRequest(name, opts) {
		opts = opts || {};
		var url = API_BASE + encodeURIComponent(name) + (opts.query ? qs(opts.query) : '');
		var init = {
			method: opts.method || 'GET',
			credentials: 'same-origin',
			cache: 'no-store',
			headers: opts.headers || { 'X-Requested-With': 'XMLHttpRequest' }
		};
		if (opts.body !== undefined) init.body = opts.body;

		return fetch(url, init).then(function (res) {
			var ct = res.headers.get('Content-Type') || '';
			if (ct.indexOf('application/json') >= 0) {
				return res.json().catch(function () { return null; }).then(function (data) {
					if (!res.ok) {
						var code = (data && (data.error || data.message)) || '';
						if (res.status === 401 || res.status === 403) code = 'denied';
						throw makeError(code || ('http_' + res.status), res.status);
					}
					return data;
				});
			}
			return res.text().then(function (text) {
				if (!res.ok) {
					if (res.status === 401 || res.status === 403) throw makeError('denied', res.status);
					throw makeError('http_' + res.status, res.status, text);
				}
				return text;
			});
		});
	}

	function apiGet(name, params) {
		return apiRequest(name, { query: params || null });
	}

	function apiPost(name, body) {
		return apiRequest(name, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'X-Requested-With': 'XMLHttpRequest'
			},
			body: JSON.stringify(body || {})
		});
	}

	function checkResult(res) {
		if (res && (res.ok === false || res.error)) {
			var err = new Error(res.error || 'state');
			err.code = res.error || 'state';
			throw err;
		}
		return res;
	}

	function mapRpcError(err) {
		var msg = String(err && (err.message || err.code || err) || '');
		if ((err && err.status === 403) || /denied|forbidden|403|-32002|ubus code 6/i.test(msg)) {
			throw makeError('denied', 403);
		}
		if (err && typeof err === 'object' && !err.code) {
			var m = msg.match(/^([a-z][a-z0-9_]*)$/i);
			if (m) err.code = m[1];
		}
		throw err;
	}

	// ------------------------------------------------------------------
	// Device names adapter
	// ------------------------------------------------------------------
	var deviceNamesAdapter = {
		load: function () {
			return apiGet('device-names').then(function (res) {
				return (res && typeof res.devices === 'object') ? res.devices : {};
			}).catch(function () { return {}; });
		},
		save: function (mac, name, type) {
			return apiPost('device-name-set', {
				mac: mac,
				name: name == null ? '' : name,
				type: type == null ? '' : type
			}).then(function (res) {
				if (res && (res.ok === false || res.error)) {
					var err = new Error(res.error || 'state');
					err.code = res.error || 'state';
					throw err;
				}
				return res;
			}, mapRpcError);
		},
		reset: function () {
			return apiPost('device-names-reset', {}).then(function (res) {
				if (res && (res.ok === false || res.error)) {
					var err = new Error(res.error || 'state');
					err.code = res.error || 'state';
					throw err;
				}
				return res;
			}, mapRpcError);
		}
	};

	// ------------------------------------------------------------------
	// Interface language
	// ------------------------------------------------------------------
	var language = {
		current: document.documentElement.getAttribute('lang') || 'en',
		load: function () {
			return apiGet('languages').then(function (info) {
				if (!info || !Array.isArray(info.options)) return { options: [], selected: 'auto' };
				return { options: info.options, selected: info.selected || 'auto' };
			}).catch(function () { return { options: [], selected: 'auto' }; });
		},
		set: function (code) {
			return language.load().then(function (info) {
				if (code !== 'auto' && !info.options.some(function (o) { return o.code === code; }))
					throw new Error('Language not installed: ' + code);
				return apiPost('language-set', { lang: code }).then(checkResult).catch(mapRpcError);
			});
		}
	};

	// ------------------------------------------------------------------
	// Dashboard provider
	// ------------------------------------------------------------------
	var provider = {
		board: function () {
			return apiGet('board').then(function (r) { return (r && r.hostname) ? r : null; });
		},
		info: function () {
			return apiGet('info').then(function (r) {
				if (!r || !(r.memory || r.uptime != null)) return null;
				return r;
			});
		},
		cpuStat: function () { return apiGet('cpu-stat'); },
		interfaces: function () {
			return apiGet('interfaces').then(function (r) {
				return (Array.isArray(r) && r.length) ? r : null;
			});
		},
		devStats: function (dev, alt) {
			return apiGet('dev-stats', { dev: dev || '', alt: alt || '' }).then(function (r) {
				return (r && typeof r === 'object' && !Array.isArray(r) && r.rx_bytes != null) ? r : null;
			});
		},
		allDevices: function () {
			return apiGet('all-devices').then(function (r) {
				return (r && typeof r === 'object' && !Array.isArray(r) && Object.keys(r).length) ? r : null;
			});
		},
		topologyWired: function () { return apiGet('topology-wired'); },
		topologyRoutes: function () { return apiGet('topology-routes'); },
		netDevices: function () {
			return apiGet('net-devices').then(function (r) {
				return (r && typeof r === 'object' && !Array.isArray(r) && Object.keys(r).length) ? r : null;
			});
		},
		leases: function () {
			return apiGet('leases').then(function (r) {
				return (r && Array.isArray(r.dhcp_leases)) ? r : null;
			});
		},
		wireless: function () {
			return apiGet('wireless').then(function (r) {
				if (r === 0) return {};
				if (r && typeof r === 'object' && !Array.isArray(r)) return r;
				throw new Error('Invalid wireless response');
			});
		},
		hostHints: function () {
			return apiGet('host-hints').then(function (r) {
				return (r && typeof r === 'object' && !Array.isArray(r)) ? r : {};
			});
		},
		deviceNames: function () { return deviceNamesAdapter.load(); },
		stations: function (ifnames) {
			var list = (ifnames || []).filter(Boolean);
			if (!list.length) return Promise.resolve([]);
			return apiGet('stations', { devs: list.join(',') }).then(function (r) {
				if (r === null || r === undefined) return null;
				return Array.isArray(r) ? r : [];
			}).catch(function () { return null; });
		},
		neighbors: function () {
			return apiGet('neighbors').then(function (r) { return typeof r === 'string' ? r : ''; });
		},
		conntrack: function () {
			return apiGet('conntrack').then(function (r) {
				return Array.isArray(r) ? r : [null, null];
			});
		},
		temperatures: function () {
			return apiGet('temperatures').then(function (r) {
				return Array.isArray(r) ? r : [];
			});
		}
	};

	// ------------------------------------------------------------------
	// Menu helpers
	// ------------------------------------------------------------------
	function getChildren(node) {
		return (node && Array.isArray(node.children)) ? node.children : [];
	}

	function findChild(node, name) {
		var kids = getChildren(node);
		for (var i = 0; i < kids.length; i++) {
			if (kids[i] && kids[i].name === name) return kids[i];
		}
		return null;
	}

	function renderTabMenu(tree, url, level) {
		var container = document.querySelector('#tabmenu');
		var ul = E('ul', { 'class': 'tabs' });
		var children = getChildren(tree);
		var activeNode = null;

		children.forEach(function (child) {
			var isActive = (L.env.dispatchpath[3 + (level || 0)] == child.name);
			var className = 'tabmenu-item-' + child.name + ' ' + (isActive ? 'active' : '');
			ul.appendChild(E('li', { 'class': className }, [
				E('a', { href: L.url(url, child.name), 'aria-current': isActive ? 'page' : null }, [ tr(child.title) ])
			]));
			if (isActive) activeNode = child;
		});

		if (!ul.children.length || !container) return [];
		container.appendChild(ul);
		container.style.display = '';
		if (activeNode)
			renderTabMenu(activeNode, url + '/' + activeNode.name, (level || 0) + 1);
		return ul;
	}

	function mountDashboard(rootName, known) {
		var main = document.getElementById('maincontent');
		var view = document.getElementById('view');
		if (!main) return;
		var app = document.querySelector('.cb-app');
		function link(p) {
			return known[rootName + '/' + p] ? L.url(rootName, p) : null;
		}
		var host = E('div', { 'id': 'cb-dashboard' });
		main.insertBefore(host, (view && view.parentNode === main) ? view : null);

		C.Dashboard.mount(host, provider, {
			urls: {
				network: link('network/network'),
				wireless: link('network/wireless'),
				devices: link('network/dhcp')
			},
			dashboardAttr: (app && app.dataset && app.dataset.dashboard) || '',
			saveLayout: function (layout) {
				var s = C.dashboardLayout.serialize(layout);
				var body = {
					action: 'set',
					hero: s.hero,
					topology: s.topology,
					sections: s.sections,
					monitor: s.monitor,
					tiles: s.tiles,
					details: s.details
				};
				return apiPost('dashboard-set', body).then(function (res) {
					checkResult(res);
					if (app && app.dataset)
						app.dataset.dashboard = C.dashboardLayout.encodeAttr(layout);
					return res;
				}, mapRpcError);
			},
			resetLayout: function () {
				return apiPost('dashboard-reset', { action: 'reset' }).then(function (res) {
					checkResult(res);
					if (app && app.dataset)
						delete app.dataset.dashboard;
					return res;
				}, mapRpcError);
			},
			saveDeviceName: function (mac, name, type) {
				return deviceNamesAdapter.save(mac, name, type);
			},
			resetDeviceNames: function () {
				return deviceNamesAdapter.reset();
			}
		});

		C.detailsToggle(host, C.mode.get() === 'pro', function () {});
	}

	function render(tree) {
		var roots = getChildren(tree);
		var reqRoot = L.env.requestpath.length ? L.env.requestpath[0] : null;
		var root = roots.filter(function (c) { return c.name === reqRoot; })[0] || roots[0];
		if (!C || !root) return;

		var categories = getChildren(root).map(function (cat) {
			return {
				name: cat.name,
				title: tr(cat.title),
				path: root.name + '/' + cat.name,
				url: L.url(root.name, cat.name),
				children: getChildren(cat).map(function (ch) {
					return {
						name: ch.name,
						title: C.t(tr(ch.title)),
						path: root.name + '/' + cat.name + '/' + ch.name,
						url: L.url(root.name, cat.name, ch.name)
					};
				})
			};
		});

		var known = {};
		categories.forEach(function (c) {
			known[c.path] = c;
			c.children.forEach(function (ch) { known[ch.path] = ch; });
		});

		var app = document.querySelector('.cb-app');
		var home = known[root.name + '/status/overview'];
		if (home) {
			var brand = document.querySelector('.cb-brand');
			if (brand) brand.href = home.url;
			var path = (C.initialPath || (window.location && window.location.pathname) || '').replace(/\/+$/, '');
			var entry = L.url().replace(/\/+$/, '');
			var admin = L.url(root.name).replace(/\/+$/, '');
			if (app && app.dataset && app.dataset.defaultHome === '1' &&
				(path === entry || path === admin) &&
				L.env.dispatchpath.join('/') !== home.path) {
				window.location.replace(home.url);
				return;
			}
		}

		if (C.deviceNames && typeof C.deviceNames.configure === 'function')
			C.deviceNames.configure(deviceNamesAdapter);

		C.initShell({
			logoutUrl: known[root.name + '/logout'] ? L.url(root.name, 'logout') : null,
			language: language
		});

		C.renderNav({
			root: root.name,
			categories: categories,
			activePath: L.env.dispatchpath,
			url: function (p) { return L.url(p); },
			simpleMenuAttr: (app && app.dataset && app.dataset.simpleMenu) || '',
			saveSimpleMenu: function (cfg) {
				var s = C.simpleMenu.serialize(cfg);
				return apiPost('simple-menu-set', {
					action: 'set',
					common: s.common,
					system: s.system
				}).then(function (res) {
					checkResult(res);
					if (app && app.dataset)
						app.dataset.simpleMenu = C.simpleMenu.encodeAttr(cfg);
					return res;
				}, mapRpcError);
			},
			resetSimpleMenu: function () {
				return apiPost('simple-menu-reset', { action: 'reset' }).then(function (res) {
					checkResult(res);
					if (app && app.dataset)
						delete app.dataset.simpleMenu;
					return res;
				}, mapRpcError);
			}
		});

		var dp = L.env.dispatchpath;
		var cat = known[dp.slice(0, 2).join('/')];
		var page = dp.length >= 3 ? known[dp.slice(0, 3).join('/')] : null;
		C.setTitle([ cat && cat.title, page && page.title ]);

		if (dp.length >= 3) {
			var node = tree, url = '';
			for (var i = 0; i < 3 && node; i++) {
				node = findChild(node, dp[i]);
				url = url + (url ? '/' : '') + dp[i];
			}
			if (node) renderTabMenu(node, url);
		}

		if (dp.join('/') === root.name + '/status/overview')
			mountDashboard(root.name, known);
	}

	function markActiveUrlTabs() {
		var here = String((window.location && window.location.pathname) || '').replace(/\/+$/, '');
		if (!here) return;
		var items = document.querySelectorAll('ul.tabs > li');
		for (var i = 0; i < items.length; i++) {
			var li = items[i];
			var a = li.querySelector(':scope > a[href]');
			if (!a) continue;
			var path = '';
			try {
				path = new URL(a.getAttribute('href'), window.location.href).pathname.replace(/\/+$/, '');
			} catch (e) {
				continue;
			}
			var active = (path && path === here);
			li.classList.toggle('active', active);
			if (active) a.setAttribute('aria-current', 'page');
			else a.removeAttribute('aria-current');
		}
	}

	function boot() {
		var app = document.querySelector('.cb-app');
		if (!app) return;
		render(BOOT.menu || { name: '', title: '', children: [] });
		markActiveUrlTabs();
	}

	if (document.readyState === 'loading')
		document.addEventListener('DOMContentLoaded', boot);
	else
		boot();

	// Library-style exports are also useful to the theme settings page.
	window.CarbonLuCI = {
		E: E,
		apiGet: apiGet,
		apiPost: apiPost,
		language: language,
		deviceNames: deviceNamesAdapter,
		checkResult: checkResult,
		mapRpcError: mapRpcError
	};
})(window, document);
