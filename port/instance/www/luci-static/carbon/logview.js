/* Carbon 10086 — unified log viewer (System Log / Kernel Log). */
(function (window, document) {
	'use strict';

	var root = document.getElementById('cb-logview');
	if (!root) return;

	var I18N = {};
	try { I18N = JSON.parse(root.getAttribute('data-i18n') || '{}') || {}; } catch (e) { I18N = {}; }

	var API = '/cgi-bin/luci/carbon-api/logs';
	var LIMITS = [100, 200, 500, 1000, 2000];
	var AUTO_MS = 5000;

	function $(id) { return document.getElementById(id); }
	var el = {
		list: $('cblv-list'),
		empty: $('cblv-empty'),
		emptyText: $('cblv-empty-text'),
		stat: $('cblv-stat'),
		updated: $('cblv-updated'),
		src: $('cblv-src'),
		more: $('cblv-more'),
		q: $('cblv-q'),
		lines: $('cblv-lines'),
		wrap: $('cblv-wrap'),
		auto: $('cblv-auto'),
		refresh: $('cblv-refresh'),
		copy: $('cblv-copy'),
		download: $('cblv-download'),
		tabs: root.querySelectorAll('.cblv-tab'),
		chips: root.querySelectorAll('.cblv-chip')
	};
	if (!el.list) return;

	function cs(key, fallback) {
		try {
			var v = window.localStorage.getItem(key);
			return v === null ? fallback : v;
		} catch (e) { return fallback; }
	}
	function csSet(key, val) {
		try { window.localStorage.setItem(key, String(val)); } catch (e) {}
	}
	function fmt(str, map) {
		var out = String(str == null ? '' : str);
		for (var k in map) {
			if (Object.prototype.hasOwnProperty.call(map, k)) {
				out = out.split('{' + k + '}').join(String(map[k]));
			}
		}
		return out;
	}
	function pad2(n) { return n < 10 ? '0' + n : String(n); }
	function hhmmss(d) { return pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds()); }
	function fmtBytes(n) {
		n = Number(n) || 0;
		if (n >= 1048576) return (n / 1048576).toFixed(1) + ' MB';
		if (n >= 1024) return (n / 1024).toFixed(1) + ' KB';
		return n + ' B';
	}

	var state = {
		src: root.getAttribute('data-default') || 'messages',
		limit: 200,
		data: null,
		rows: [],
		filtered: [],
		level: 'all',
		query: '',
		trimmed: '',
		loading: false,
		error: null,
		lastUpdated: null,
		seq: 0
	};

	if (cs('carbon.log.wrap', '1') === '0') {
		el.wrap.checked = false;
		el.list.classList.add('cblv-nowrap');
	}
	if (cs('carbon.log.auto', '1') === '0') {
		el.auto.checked = false;
	}
	var savedLimit = parseInt(cs('carbon.log.lines', '200'), 10);
	if (LIMITS.indexOf(savedLimit) !== -1) {
		state.limit = savedLimit;
		el.lines.value = String(savedLimit);
	}

	/* Keep the search input debounce handle. */
	var searchTimer = null;

	/* ---------- parsing ---------- */

	var RSYSLOG_RE = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?\s+(\d)\s+(.*)$/;

	function parseLine(raw) {
		raw = String(raw == null ? '' : raw);
		var m = RSYSLOG_RE.exec(raw);
		if (m) {
			var sev = parseInt(m[3], 10);
			var rest = m[4];
			var tag = '';
			var msg = rest;
			var idx = rest.indexOf(':');
			if (idx > 0 && idx <= 64) {
				var cand = rest.slice(0, idx);
				if (cand.indexOf(' ') === -1) {
					tag = cand;
					msg = rest.slice(idx + 1).replace(/^\s+/, '');
				}
			} else if (idx === 0) {
				msg = rest.slice(1).replace(/^\s+/, '');
			}
			var lvl = sev <= 3 ? 'err' : sev === 4 ? 'warn' : sev <= 6 ? 'info' : 'dbg';
			return {
				raw: raw,
				lvl: lvl,
				time: m[1].slice(5) + ' ' + m[2],
				timeTitle: m[1] + ' ' + m[2],
				tag: tag,
				msg: msg
			};
		}
		var k = /^\s*\[\s*([0-9]+\.[0-9]+)\]\s*(.*)$/.exec(raw);
		if (k) {
			var text = k[2];
			var klvl = /panic|oops|BUG:|kernel BUG|Call Trace|segfault|error|failed|failure/i.test(text) ? 'err'
				: /warn|timeout|denied|refused|reset|retry|drop/i.test(text) ? 'warn' : 'info';
			return {
				raw: raw,
				lvl: klvl,
				time: '+' + k[1] + 's',
				timeTitle: raw,
				tag: '',
				msg: text
			};
		}
		return {
			raw: raw,
			lvl: 'info',
			time: '',
			timeTitle: '',
			tag: '',
			msg: raw
		};
	}

	/* ---------- filtering / rendering ---------- */

	function applyFilter() {
		var q = state.trimmed.toLowerCase();
		var lvl = state.level;
		var out = [];
		for (var i = 0; i < state.rows.length; i++) {
			var e = state.rows[i];
			if (lvl !== 'all' && e.lvl !== lvl) continue;
			if (q && e.raw.toLowerCase().indexOf(q) === -1) continue;
			out.push(e);
		}
		state.filtered = out;
	}

	function hasActiveFilter() {
		return state.trimmed !== '' || state.level !== 'all';
	}

	function appendHighlighted(parent, text, qLower) {
		text = String(text == null ? '' : text);
		if (!qLower) {
			parent.textContent = text;
			return;
		}
		var lower = text.toLowerCase();
		var pos = 0;
		var idx;
		while (pos <= text.length && (idx = lower.indexOf(qLower, pos)) !== -1) {
			if (idx > pos) parent.appendChild(document.createTextNode(text.slice(pos, idx)));
			var mark = document.createElement('mark');
			mark.className = 'cblv-mark';
			mark.textContent = text.slice(idx, idx + qLower.length);
			parent.appendChild(mark);
			pos = idx + qLower.length;
			if (qLower.length === 0) break;
		}
		if (pos < text.length) parent.appendChild(document.createTextNode(text.slice(pos)));
	}

	function makeRow(e, qLower) {
		var row = document.createElement('div');
		row.className = 'cblv-row';
		row.setAttribute('data-lvl', e.lvl);

		var t = document.createElement('span');
		t.className = 'cblv-t';
		t.textContent = e.time;
		if (e.timeTitle) t.title = e.timeTitle;

		var lvl = document.createElement('span');
		lvl.className = 'cblv-lvl ' + e.lvl;
		lvl.textContent = String(I18N[e.lvl] || e.lvl).toUpperCase();

		var main = document.createElement('div');
		main.className = 'cblv-main';
		if (e.tag) {
			var tag = document.createElement('span');
			tag.className = 'cblv-tag';
			tag.title = e.tag;
			appendHighlighted(tag, e.tag, qLower);
			main.appendChild(tag);
		}
		var msg = document.createElement('span');
		msg.className = 'cblv-msg';
		appendHighlighted(msg, e.msg, qLower);
		main.appendChild(msg);

		row.appendChild(t);
		row.appendChild(lvl);
		row.appendChild(main);
		return row;
	}

	function showEmpty(text) {
		el.list.style.display = 'none';
		el.empty.hidden = false;
		el.emptyText.textContent = text || '';
	}
	function hideEmpty() {
		el.empty.hidden = true;
		el.list.style.display = '';
	}

	function updateMeta() {
		var data = state.data;
		var loaded = state.rows.length;
		var total = data && typeof data.total === 'number' ? data.total : loaded;
		if (state.error) {
			el.stat.textContent = '';
			el.updated.textContent = '';
			el.src.textContent = '';
			el.more.hidden = true;
			return;
		}
		if (!data) {
			el.stat.textContent = I18N.loading || '';
			el.updated.textContent = '';
			el.src.textContent = '';
			el.more.hidden = true;
			return;
		}
		if (hasActiveFilter()) {
			el.stat.textContent = fmt(I18N.stat_filtered || '{matched} / {loaded}', {
				matched: state.filtered.length,
				loaded: loaded,
				total: total
			});
		} else {
			el.stat.textContent = fmt(I18N.stat || '{loaded} / {total}', {
				loaded: loaded,
				total: total
			});
		}
		el.updated.textContent = state.lastUpdated
			? fmt(I18N.updated || '{t}', { t: hhmmss(state.lastUpdated) })
			: '';
		var srcBits = [];
		if (data.path) srcBits.push(data.path);
		if (typeof data.size === 'number' && data.size >= 0) srcBits.push(fmtBytes(data.size));
		if (data.rotated) srcBits.push(I18N.rotated || 'rotated');
		el.src.textContent = srcBits.join(' · ');
		el.src.title = srcBits.join(' · ');

		var limIdx = LIMITS.indexOf(state.limit);
		var canMore = !!(data.truncated && state.rows.length < total && limIdx >= 0 && limIdx < LIMITS.length - 1);
		el.more.hidden = !canMore;
	}

	function render(opts) {
		opts = opts || {};
		var mode = opts.scroll || 'preserve';
		var list = el.list;
		var prevScroll = list.scrollTop;
		var prevHeight = list.scrollHeight;
		var nearBottom = (list.scrollHeight - list.scrollTop - list.clientHeight) < 48;

		if (state.error) {
			showEmpty(state.error);
			updateMeta();
			return;
		}
		if (!state.data) {
			if (state.loading) showEmpty(I18N.loading || '');
			else showEmpty(I18N.empty || '');
			updateMeta();
			return;
		}
		if (!state.data.available) {
			showEmpty(I18N.unavailable || I18N.empty || '');
			updateMeta();
			return;
		}
		if (state.rows.length === 0) {
			showEmpty(I18N.empty || '');
			updateMeta();
			return;
		}
		if (state.filtered.length === 0) {
			showEmpty(I18N.no_match || I18N.empty || '');
			updateMeta();
			return;
		}

		hideEmpty();
		var qLower = state.trimmed.toLowerCase();
		var frag = document.createDocumentFragment();
		var scrollTop = list.scrollTop;
		for (var i = 0; i < state.filtered.length; i++) {
			frag.appendChild(makeRow(state.filtered[i], qLower));
		}
		list.textContent = '';
		list.appendChild(frag);

		if (mode === 'bottom') {
			list.scrollTop = list.scrollHeight;
		} else if (mode === 'refresh') {
			list.scrollTop = nearBottom ? list.scrollHeight : scrollTop;
		} else if (mode === 'prepend') {
			list.scrollTop = scrollTop + (list.scrollHeight - prevHeight);
		} else {
			list.scrollTop = scrollTop;
		}
		updateMeta();
	}

	/* ---------- loading ---------- */

	function isSelecting() {
		try {
			var sel = window.getSelection();
			if (!sel || sel.isCollapsed) return false;
			var node = sel.anchorNode;
			return !!(node && el.list.contains(node));
		} catch (e) { return false; }
	}

	function setBusy(on) {
		if (!el.refresh) return;
		if (on) el.refresh.classList.add('is-busy');
		else el.refresh.classList.remove('is-busy');
	}

	function load(opts) {
		opts = opts || {};
		var seq = ++state.seq;
		var silent = !!opts.silent;
		state.loading = true;
		if (!silent) {
			el.list.classList.add('is-loading');
			setBusy(true);
			if (!state.data) {
				showEmpty(I18N.loading || '');
				updateMeta();
			}
		}
		var url = API + '?src=' + encodeURIComponent(state.src) + '&lines=' + encodeURIComponent(String(state.limit)) + '&_=' + Date.now();
		fetch(url, { credentials: 'same-origin', cache: 'no-store', headers: { 'Accept': 'application/json' } })
			.then(function (res) {
				if (res.status === 403) {
					var e403 = new Error('denied');
					e403.denied = true;
					throw e403;
				}
				if (!res.ok) throw new Error('http_' + res.status);
				return res.json();
			})
			.then(function (data) {
				if (seq !== state.seq) return;
				if (!data || data.ok === false) throw new Error('bad_payload');
				state.data = data;
				state.rows = [];
				var lines = data.lines || [];
				for (var i = 0; i < lines.length; i++) state.rows.push(parseLine(lines[i]));
				applyFilter();
				state.error = null;
				state.loading = false;
				state.lastUpdated = new Date();
				el.list.classList.remove('is-loading');
				setBusy(false);
				render({ scroll: opts.scroll || (silent ? 'refresh' : 'bottom') });
			})
			.catch(function (err) {
				if (seq !== state.seq) return;
				state.loading = false;
				el.list.classList.remove('is-loading');
				setBusy(false);
				if (err && err.denied) {
					state.error = I18N.session || I18N.error || 'Error';
				} else {
					state.error = I18N.error || 'Error';
				}
				render({ scroll: 'preserve' });
			});
	}

	/* ---------- UI state sync ---------- */

	function syncTabs() {
		for (var i = 0; i < el.tabs.length; i++) {
			var b = el.tabs[i];
			var on = b.getAttribute('data-src') === state.src;
			b.classList.toggle('is-active', on);
			b.setAttribute('aria-selected', on ? 'true' : 'false');
		}
	}
	function syncChips() {
		for (var i = 0; i < el.chips.length; i++) {
			var b = el.chips[i];
			b.classList.toggle('is-active', b.getAttribute('data-level') === state.level);
		}
	}

	function switchSource(src) {
		if (!src || src === state.src) return;
		state.src = src;
		state.data = null;
		state.rows = [];
		state.filtered = [];
		state.error = null;
		syncTabs();
		load({ scroll: 'bottom' });
	}

	/* ---------- events ---------- */

	for (var ti = 0; ti < el.tabs.length; ti++) {
		el.tabs[ti].addEventListener('click', function () {
			switchSource(this.getAttribute('data-src'));
		});
	}
	for (var ci = 0; ci < el.chips.length; ci++) {
		el.chips[ci].addEventListener('click', function () {
			state.level = this.getAttribute('data-level') || 'all';
			syncChips();
			applyFilter();
			render({ scroll: 'bottom' });
		});
	}

	el.q.addEventListener('input', function () {
		var val = el.q.value;
		if (searchTimer) window.clearTimeout(searchTimer);
		searchTimer = window.setTimeout(function () {
			searchTimer = null;
			state.query = val;
			state.trimmed = val.replace(/^\s+|\s+$/g, '');
			applyFilter();
			render({ scroll: 'bottom' });
		}, 130);
	});
	el.q.addEventListener('keydown', function (ev) {
		if (ev.key === 'Escape') {
			if (el.q.value) {
				el.q.value = '';
				state.query = '';
				state.trimmed = '';
				applyFilter();
				render({ scroll: 'bottom' });
			} else {
				el.q.blur();
			}
		}
	});

	document.addEventListener('keydown', function (ev) {
		var tag = (ev.target && ev.target.tagName) || '';
		if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
		if (ev.key === '/' && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
			ev.preventDefault();
			el.q.focus();
			el.q.select();
		}
	});

	el.wrap.addEventListener('change', function () {
		el.list.classList.toggle('cblv-nowrap', !el.wrap.checked);
		csSet('carbon.log.wrap', el.wrap.checked ? '1' : '0');
	});
	el.auto.addEventListener('change', function () {
		csSet('carbon.log.auto', el.auto.checked ? '1' : '0');
	});
	el.lines.addEventListener('change', function () {
		var n = parseInt(el.lines.value, 10);
		if (LIMITS.indexOf(n) === -1) n = 200;
		state.limit = n;
		csSet('carbon.log.lines', n);
		load({ scroll: 'bottom' });
	});
	el.more.addEventListener('click', function () {
		var idx = LIMITS.indexOf(state.limit);
		if (idx < 0 || idx >= LIMITS.length - 1) return;
		state.limit = LIMITS[idx + 1];
		el.lines.value = String(state.limit);
		csSet('carbon.log.lines', state.limit);
		load({ scroll: 'prepend' });
	});
	el.refresh.addEventListener('click', function () {
		if (state.loading) return;
		load({ scroll: 'refresh' });
	});

	/* ---------- copy / download ---------- */

	function visibleRaw() {
		var out = [];
		for (var i = 0; i < state.filtered.length; i++) out.push(state.filtered[i].raw);
		return out.join('\n');
	}

	function flashButton(btn, ok) {
		if (!btn) return;
		var label = btn.querySelector('span');
		if (!label) return;
		var orig = btn.getAttribute('data-label') || label.textContent;
		btn.setAttribute('data-label', orig);
		label.textContent = ok ? (I18N.copied || 'Copied') : (I18N.copy_fail || 'Failed');
		btn.classList.add('is-ok');
		window.setTimeout(function () {
			label.textContent = orig;
			btn.classList.remove('is-ok');
		}, 1600);
	}

	function copyText(text) {
		return new Promise(function (resolve, reject) {
			function fallback() {
				try {
					var ta = document.createElement('textarea');
					ta.value = text;
					ta.setAttribute('readonly', '');
					ta.style.position = 'fixed';
					ta.style.top = '-1000px';
					ta.style.opacity = '0';
					document.body.appendChild(ta);
					ta.select();
					ta.setSelectionRange(0, ta.value.length);
					var ok = document.execCommand('copy');
					document.body.removeChild(ta);
					if (ok) resolve(); else reject(new Error('copy'));
				} catch (e) { reject(e); }
			}
			if (window.navigator && window.navigator.clipboard && window.navigator.clipboard.writeText) {
				window.navigator.clipboard.writeText(text).then(resolve, fallback);
			} else {
				fallback();
			}
		});
	}

	el.copy.addEventListener('click', function () {
		if (!state.filtered.length) {
			flashButton(el.copy, false);
			return;
		}
		copyText(visibleRaw()).then(function () {
			flashButton(el.copy, true);
		}, function () {
			flashButton(el.copy, false);
		});
	});

	el.download.addEventListener('click', function () {
		if (!state.filtered.length) return;
		var now = new Date();
		var stamp = now.getFullYear() + pad2(now.getMonth() + 1) + pad2(now.getDate()) + '-' + pad2(now.getHours()) + pad2(now.getMinutes()) + pad2(now.getSeconds());
		var blob = new Blob([visibleRaw() + '\n'], { type: 'text/plain;charset=utf-8' });
		var url = URL.createObjectURL(blob);
		var a = document.createElement('a');
		a.href = url;
		a.download = state.src + '-' + stamp + '.log';
		document.body.appendChild(a);
		a.click();
		document.body.removeChild(a);
		window.setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
	});

	/* ---------- auto refresh ---------- */

	window.setInterval(function () {
		if (!el.auto.checked) return;
		if (document.hidden || document.visibilityState === 'hidden') return;
		if (state.loading) return;
		if (isSelecting()) return;
		load({ silent: true, scroll: 'refresh' });
	}, AUTO_MS);

	document.addEventListener('visibilitychange', function () {
		if (!document.hidden && el.auto.checked && !state.loading && !state.error) {
			load({ silent: true, scroll: 'refresh' });
		}
	});

	/* ---------- init ---------- */

	syncTabs();
	syncChips();
	load({ scroll: 'bottom' });
})(window, document);
