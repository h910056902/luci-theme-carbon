/* Carbon — simplified wireless settings page (10086 instance).
   Renders the vendor nradio_wifi/devcfg CBI map in a compact two-card layout
   while keeping every stock field and CBI dependency intact. */
(function () {
	'use strict';

	var section = document.getElementById('cbi-cloudd-d0');
	if (!section || section.shadowRoot) return;
	var map = document.getElementById('cbi-cloudd');
	var form = section.closest ? section.closest('form') : null;
	if (!map || !form) return;

	var htmlLang = (document.documentElement.getAttribute('lang') || '').toLowerCase();
	var zh = htmlLang.indexOf('zh') === 0 ||
		document.body.classList.contains('lang_zh-cn') ||
		document.body.classList.contains('lang_zh_cn');
	function L(z, e) { return zh ? z : e; }

	var actions = map.querySelector('.wifi-a-actions') || document.querySelector('.wifi-a-actions');
	var ds = (actions && actions.dataset) || {};
	var cfg = {
		overviewUrl: ds.overviewUrl || '',
		msgReset: ds.msgReset || L('恢复当前已保存的配置？未保存的修改将丢失。', 'Reset to the saved configuration? Unsaved changes will be lost.'),
		msgCheck: ds.msgCheck || L('部分设置无效，请检查后重试。', 'Some settings are invalid. Check them and try again.'),
		msgSave: ds.msgSave || L('无线配置已修改，确定要保存并应用吗？保存后 Wi-Fi 会重启，设备需要重新连接。', 'Wi-Fi settings changed. Save and apply? The Wi-Fi network will restart and devices will reconnect.'),
		msgSaving: ds.msgSaving || L('正在应用，请稍候…', 'Applying changes, please wait…'),
		msgError: ds.msgError || L('应用失败，请稍后重试。', 'Apply failed. Please try again.'),
		msgOn: ds.msgOn || L('已开启', 'On'),
		msgOff: ds.msgOff || L('已关闭', 'Off'),
		msgShow: ds.msgShow || L('显示密码', 'Show password'),
		msgHide: ds.msgHide || L('隐藏密码', 'Hide password')
	};

	/* ---------- tiny inline icons ---------------------------------------- */
	var ICONS = {
		wifi: '<path d="M2.6 8.7C6.4 5.2 9.8 3.7 12 3.7s5.6 1.5 9.4 5"/><path d="M5.8 12.2c2.4-2.3 4.4-3.3 6.2-3.3s3.8 1 6.2 3.3"/><path d="M9.2 15.7c1.2-1.1 2.1-1.6 2.8-1.6s1.6.5 2.8 1.6"/><circle cx="12" cy="19.2" r="1.35" fill="currentColor" stroke="none"/>',
		link: '<path d="M10 13.8a3.6 3.6 0 0 0 5.1 0l3-3a3.6 3.6 0 0 0-5.1-5.1l-1.1 1.1"/><path d="M14 10.2a3.6 3.6 0 0 0-5.1 0l-3 3a3.6 3.6 0 0 0 5.1 5.1l1.1-1.1"/>',
		eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
		eyeOff: '<path d="M3 3l18 18"/><path d="M10.6 5.1A10.9 10.9 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.3 4.2M6.5 6.9C3.9 8.6 2 12 2 12s3.6 7 10 7c1.8 0 3.4-.5 4.8-1.3"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
		arrow: '<path d="M7 17 17 7"/><path d="M8 7h9v9"/>',
		sliders: '<path d="M4 7h8"/><path d="M17 7h3"/><circle cx="14.5" cy="7" r="2.2"/><path d="M4 17h3"/><path d="M11 17h9"/><circle cx="9.5" cy="17" r="2.2"/>',
		reset: '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3 8.8"/><path d="M3 4.5v4.8h4.8"/>',
		check: '<path d="M20 6.5 9.4 17.1 4 11.7"/>'
	};
	function icon(name) {
		var span = document.createElement('span');
		span.className = 'wl-ico';
		span.setAttribute('aria-hidden', 'true');
		span.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" focusable="false">' + ICONS[name] + '</svg>';
		return span;
	}

	/* ---------- heading --------------------------------------------------- */
	var main = document.getElementById('maincontent');
	if (main) main.classList.add('wl-page');
	document.body.classList.add('wl-page-body');

	var stockTitle = map.querySelector('h2');
	var headingText = stockTitle ? (stockTitle.textContent || '').replace(/\s+/g, ' ').trim() : '';
	if (!headingText) headingText = L('无线配置', 'Wireless');

	var head = document.createElement('div');
	head.className = 'wl-head';
	var headMain = document.createElement('div');
	headMain.className = 'wl-head-main';
	var heroIco = icon('wifi');
	heroIco.className = 'wl-ico wl-hero-ico';
	var heroText = document.createElement('div');
	heroText.className = 'wl-hero-text';
	var h1 = document.createElement('h1');
	h1.className = 'wl-title';
	h1.textContent = headingText;
	var sub = document.createElement('p');
	sub.className = 'wl-sub';
	sub.textContent = L('管理 2.4 GHz 与 5 GHz 无线网络', 'Manage your 2.4 GHz and 5 GHz wireless networks');
	var heroChips = [];
	var chipRow = document.createElement('div');
	chipRow.className = 'wl-hero-chips';
	for (var hc = 0; hc < 2; hc++) {
		var hchip = document.createElement('span');
		hchip.className = 'wl-hero-chip';
		hchip.setAttribute('data-on', 'true');
		var hdot = document.createElement('span');
		hdot.className = 'wl-hero-dot';
		hdot.setAttribute('aria-hidden', 'true');
		var hlabel = document.createElement('span');
		hlabel.textContent = (hc === 0 ? '2.4 GHz' : '5 GHz') + ' · ' + cfg.msgOn;
		hchip.appendChild(hdot);
		hchip.appendChild(hlabel);
		chipRow.appendChild(hchip);
		heroChips.push({ chip: hchip, label: hlabel });
	}
	heroText.appendChild(h1);
	heroText.appendChild(sub);
	heroText.appendChild(chipRow);
	headMain.appendChild(heroIco);
	headMain.appendChild(heroText);
	head.appendChild(headMain);
	if (cfg.overviewUrl) {
		var headSide = document.createElement('div');
		headSide.className = 'wl-head-side';
		var ovLink = document.createElement('a');
		ovLink.className = 'wl-overview-link';
		ovLink.href = cfg.overviewUrl;
		var ovText = document.createElement('span');
		ovText.textContent = L('无线状态与连接设备', 'Wireless status & clients');
		ovLink.appendChild(ovText);
		var arrow = icon('arrow');
		arrow.className = 'wl-ico wl-link-arrow';
		ovLink.appendChild(arrow);
		headSide.appendChild(ovLink);
		head.appendChild(headSide);
	}
	form.parentNode.insertBefore(head, form);

	/* ---------- shadow DOM card layout ----------------------------------- */
	var SHADOW_CSS = [
		':host { display: block; min-width: 0; }',
		'*, *::before, *::after { box-sizing: border-box; }',
		'.wl-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; align-items: start; min-width: 0; }',
		'.wl-card { position: relative; min-width: 0; background: var(--cb-card); border: 1px solid var(--cb-border); border-radius: 22px; box-shadow: var(--cb-shadow); overflow: hidden; }',
		'.wl-card-unify { background: linear-gradient(115deg, var(--cb-accent-t) 0%, transparent 56%), var(--cb-card); border-color: var(--cb-accent-t); }',
		'.wl-grid[data-mode="unified"] .wl-card-unify { background: linear-gradient(180deg, var(--cb-accent-t) 0, transparent 190px), var(--cb-card); }',
		'.wl-rows { min-width: 0; }',
		'.wl-grid[data-mode="unified"] .wl-band { display: none; }',
		'@media (min-width: 900px) {',
		'  .wl-grid[data-mode="split"] { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }',
		'  .wl-grid[data-mode="split"] .wl-card-unify { grid-column: 1 / -1; }',
		'}',
		'.wl-band { --wl-band-color: var(--cb-accent); --wl-band-tint: var(--cb-accent-t); --wl-band-grad: linear-gradient(135deg, #4f5bea, #7a6cf6); }',
		'.wl-band[data-band="0"] { --wl-band-color: var(--cb-accent); --wl-band-tint: var(--cb-accent-t); --wl-band-grad: linear-gradient(135deg, #4f5bea, #7a6cf6); }',
		'.wl-band[data-band="1"] { --wl-band-color: var(--cb-teal); --wl-band-tint: rgba(13, 148, 136, .12); --wl-band-grad: linear-gradient(135deg, #0d9488, #1fb98a); }',
		'.wl-band-head { position: relative; display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: start; gap: 13px; padding: 18px 20px 16px; border-bottom: 1px solid var(--cb-sep); background: linear-gradient(135deg, var(--wl-band-tint), transparent 64%); overflow: hidden; min-width: 0; }',
		'.wl-band-head::after { content: ""; position: absolute; right: -46px; top: -52px; width: 174px; height: 174px; border-radius: 50%; background: repeating-radial-gradient(circle at center, transparent 0 15px, var(--wl-band-tint) 15px 17px); opacity: .7; pointer-events: none; }',
		'.wl-band-ico { position: relative; z-index: 1; width: 46px; height: 46px; border-radius: 15px; display: grid; place-items: center; flex: none; background: var(--wl-band-grad); color: #fff; box-shadow: 0 10px 20px -10px var(--wl-band-color), inset 0 1px 0 rgba(255, 255, 255, .25); }',
		'.wl-band-ico svg { display: block; width: 23px; height: 23px; }',
		'.wl-band-info { position: relative; z-index: 1; min-width: 0; }',
		'.wl-band-titleline { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; min-width: 0; }',
		'.wl-band-title { margin: 0; font-size: 17.5px; font-weight: 700; letter-spacing: -.015em; line-height: 1.25; color: var(--cb-text); }',
		'.wl-band-state { display: inline-flex; align-items: center; padding: 2px 9px; border-radius: 999px; background: var(--cb-green-t); color: var(--cb-green); font-size: 11.5px; font-weight: 650; line-height: 1.5; white-space: nowrap; }',
		'.wl-band-state[data-on="false"] { background: var(--cb-red-t); color: var(--cb-red); }',
		'.wl-band-summary { margin: 5px 0 0; display: flex; align-items: center; gap: 6px; min-width: 0; font-size: 12.5px; font-weight: 550; line-height: 1.4; color: var(--cb-text); }',
		'.wl-band-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--cb-text-3); flex: none; }',
		'.wl-band-summary[data-on="true"] .wl-band-dot { background: var(--cb-green); box-shadow: 0 0 0 3px var(--cb-green-t); }',
		'.wl-band-summary[data-on="false"] .wl-band-dot { background: var(--cb-red); box-shadow: 0 0 0 3px var(--cb-red-t); }',
		'.wl-band-ssid { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
		'.wl-band-summary[data-on="false"] .wl-band-ssid { color: var(--cb-text-3); text-decoration: line-through; }',
		'.wl-band-meta { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 9px; }',
		'.wl-meta-chip { display: inline-flex; align-items: center; padding: 2px 8px; border-radius: 7px; border: 1px solid var(--cb-border); background: var(--cb-fill-2); color: var(--cb-text-2); font-size: 11px; font-weight: 600; line-height: 1.5; white-space: nowrap; }',
		'.wl-meta-chip[hidden] { display: none; }',
		'.wl-meta-chip[data-kind="mode"] { background: var(--wl-band-tint); border-color: transparent; color: var(--wl-band-color); }',
		'@media (max-width: 760px) {',
		'  .wl-grid { gap: 12px; }',
		'  .wl-card { border-radius: 18px; }',
		'  .wl-band-head { padding: 15px 15px 13px; gap: 11px; }',
		'  .wl-band-ico { width: 42px; height: 42px; border-radius: 13px; }',
		'  .wl-band-ico svg { width: 21px; height: 21px; }',
		'  .wl-band-title { font-size: 16.5px; }',
		'}'
	].join('\n');

	var shadow = section.attachShadow({ mode: 'open' });
	var styleEl = document.createElement('style');
	styleEl.textContent = SHADOW_CSS;
	shadow.appendChild(styleEl);

	var grid = document.createElement('div');
	grid.className = 'wl-grid';
	grid.setAttribute('data-mode', 'split');

	function makeSlot(name) {
		var s = document.createElement('slot');
		if (name) s.name = name;
		return s;
	}

	var unifyCard = document.createElement('section');
	unifyCard.className = 'wl-card wl-card-unify';
	var unifyRows = document.createElement('div');
	unifyRows.className = 'wl-rows';
	unifyRows.appendChild(makeSlot('unify'));
	unifyRows.appendChild(makeSlot(''));
	unifyCard.appendChild(unifyRows);
	grid.appendChild(unifyCard);

	var bandCards = ['0', '1'].map(function (lane, i) {
		var card = document.createElement('section');
		card.className = 'wl-card wl-band';
		card.setAttribute('data-band', lane);
		var header = document.createElement('header');
		header.className = 'wl-band-head';
		var ic = icon('wifi');
		ic.className = 'wl-ico wl-band-ico';
		header.appendChild(ic);
		var info = document.createElement('div');
		info.className = 'wl-band-info';
		var titleline = document.createElement('div');
		titleline.className = 'wl-band-titleline';
		var bh = document.createElement('h2');
		bh.className = 'wl-band-title';
		bh.textContent = i === 0 ? '2.4 GHz' : '5 GHz';
		var state = document.createElement('span');
		state.className = 'wl-band-state';
		state.setAttribute('data-on', 'true');
		state.textContent = cfg.msgOn;
		titleline.appendChild(bh);
		titleline.appendChild(state);
		var summary = document.createElement('p');
		summary.className = 'wl-band-summary';
		summary.setAttribute('data-on', 'true');
		var dot = document.createElement('span');
		dot.className = 'wl-band-dot';
		dot.setAttribute('aria-hidden', 'true');
		var ssid = document.createElement('span');
		ssid.className = 'wl-band-ssid';
		summary.appendChild(dot);
		summary.appendChild(ssid);
		var meta = document.createElement('div');
		meta.className = 'wl-band-meta';
		function metaChip(kind) {
			var chip = document.createElement('span');
			chip.className = 'wl-meta-chip';
			chip.setAttribute('data-kind', kind);
			if (kind !== 'security') chip.hidden = true;
			meta.appendChild(chip);
			return chip;
		}
		var chips = {
			mode: metaChip('mode'),
			security: metaChip('security'),
			channel: metaChip('channel'),
			bw: metaChip('bw')
		};
		info.appendChild(titleline);
		info.appendChild(summary);
		info.appendChild(meta);
		header.appendChild(info);
		card.appendChild(header);
		card._wlChips = chips;
		card._wlState = state;
		card._wlSummary = summary;
		card._wlSsid = ssid;
		var rows = document.createElement('div');
		rows.className = 'wl-rows';
		rows.appendChild(makeSlot('band-' + lane));
		card.appendChild(rows);
		grid.appendChild(card);
		return card;
	});
	shadow.appendChild(grid);

	/* ---------- helpers --------------------------------------------------- */
	function endsWith(s, suffix) {
		return !!s && s.length >= suffix.length && s.slice(-suffix.length) === suffix;
	}
	function rowBySuffix(suffix) {
		var kids = section.children;
		for (var i = 0; i < kids.length; i++) {
			var el = kids[i];
			if (el.nodeType === 1 && endsWith(el.id, suffix)) return el;
		}
		return null;
	}

	var prepared = new WeakSet();
	var advSyncers = [];
	var advResetters = [];
	var passwordResetters = [];
	var dirty = false;
	var dirtyNote = actions ? actions.querySelector('#wifiDirtyNote') : null;
	function markDirty() {
		if (dirty) return;
		dirty = true;
		if (dirtyNote) dirtyNote.hidden = false;
	}
	function clearDirty() {
		dirty = false;
		if (dirtyNote) dirtyNote.hidden = true;
	}
	function clearAdvCache() {
		var nodes = form.querySelectorAll('input[data-adv-cache]');
		for (var i = 0; i < nodes.length; i++) {
			if (nodes[i].parentNode) nodes[i].parentNode.removeChild(nodes[i]);
		}
	}

	/* ---------- password reveal ------------------------------------------ */
	function preparePassword(row) {
		var input = row.querySelector('input.cbi-input-password');
		if (!input) return;
		var group = row.querySelector('.input-group');
		if (!group) return;
		var old = group.querySelector('.input-group-addon-pwd-toggle');
		var btn = document.createElement('button');
		btn.type = 'button';
		btn.className = 'wl-eye input-group-addon-pwd-toggle';
		if (input.id) btn.setAttribute('aria-controls', input.id);
		function sync() {
			var visible = input.type === 'text';
			var label = visible ? cfg.msgHide : cfg.msgShow;
			btn.setAttribute('aria-pressed', visible ? 'true' : 'false');
			btn.setAttribute('aria-label', label);
			btn.title = label;
			while (btn.firstChild) btn.removeChild(btn.firstChild);
			btn.appendChild(icon(visible ? 'eyeOff' : 'eye'));
		}
		btn.addEventListener('click', function () {
			input.type = (input.type === 'password') ? 'text' : 'password';
			sync();
			try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); }
		});
		if (old && old.parentNode) old.parentNode.replaceChild(btn, old);
		else group.appendChild(btn);
		passwordResetters.push(function () {
			input.type = 'password';
			sync();
		});
		sync();
	}

	/* ---------- advanced accordion --------------------------------------- */
	function prepareAdvanced(row) {
		var btn = row.querySelector('.wl-adv-toggle');
		if (!btn) return;
		row.classList.add('wl-row-adv');
		var input = row.querySelector('input[type="hidden"]');
		if (!input) return;
		var cbid = input.id || input.name;
		if (!cbid) return;
		if (!btn.querySelector('.wl-adv-ico')) {
			var advIco = icon('sliders');
			advIco.className = 'wl-ico wl-adv-ico';
			btn.insertBefore(advIco, btn.firstChild);
		}
		function sync() {
			var open = input.value === '1';
			btn.classList.toggle('is-open', open);
			row.classList.toggle('is-open', open);
			btn.setAttribute('aria-expanded', open ? 'true' : 'false');
		}
		function clearOldValues() {
			var nodes = form.querySelectorAll('input[data-adv-cache="' + cbid + '"]');
			for (var i = 0; i < nodes.length; i++) {
				if (nodes[i].parentNode) nodes[i].parentNode.removeChild(nodes[i]);
			}
		}
		function addHiddenValues() {
			clearOldValues();
			var depNodes = document.querySelectorAll('.cbi-value[data-depends*="' + cbid + '"]');
			for (var i = 0; i < depNodes.length; i++) {
				var fields = depNodes[i].querySelectorAll('input[name], select[name], textarea[name]');
				for (var j = 0; j < fields.length; j++) {
					var field = fields[j];
					if (!field || field === input || field.disabled || !field.name) continue;
					var val = field.value;
					if (field.type === 'checkbox') {
						if (!field.checked) continue;
						val = field.value || '1';
					}
					if (val == null) continue;
					var hidden = document.createElement('input');
					hidden.type = 'hidden';
					hidden.name = field.name;
					hidden.value = val;
					hidden.setAttribute('data-adv-cache', cbid);
					form.appendChild(hidden);
				}
			}
		}
		advSyncers.push(sync);
		advResetters.push(function () {
			input.value = '0';
			sync();
		});
		btn.addEventListener('click', function (ev) {
			ev.preventDefault();
			if (input.value === '1') addHiddenValues();
			else clearOldValues();
			input.value = (input.value === '1') ? '0' : '1';
			sync();
			if (typeof window.cbi_d_update === 'function') window.cbi_d_update();
			layout();
			refreshAll();
		});
		sync();
	}
	function syncAdvanced() {
		for (var i = 0; i < advSyncers.length; i++) advSyncers[i]();
	}
	function syncSwitchStates() {
		var list = section.querySelectorAll('input.cbi-input-checkbox[role="switch"]');
		for (var i = 0; i < list.length; i++) list[i].setAttribute('aria-checked', list[i].checked ? 'true' : 'false');
	}

	/* ---------- row decoration ------------------------------------------- */
	function prepareRow(row) {
		row.classList.add('wl-row');
		var title = row.querySelector('.cbi-value-title');
		if (title) {
			var icons = title.querySelectorAll('i, .stand_label_icon');
			for (var i = 0; i < icons.length; i++) {
				if (icons[i].parentNode) icons[i].parentNode.removeChild(icons[i]);
			}
			var clickable = title.querySelectorAll('[onclick]');
			for (var c = 0; c < clickable.length; c++) clickable[c].removeAttribute('onclick');
		}
		var rawLabel = title ? (title.textContent || '').replace(/\s+/g, ' ').trim() : '';

		var isDivider = (row.id && row.id.indexOf('wifi_underline') !== -1) || !!row.querySelector('.wl-divider');
		if (isDivider) {
			row.classList.add('wl-row-divider');
			return;
		}

		var isDiff = endsWith(row.id, '-diff_2_4_wlan');
		var chk = row.querySelector('input.cbi-input-checkbox[type="checkbox"]');
		if (chk) {
			row.classList.add('wl-row-switch');
			chk.setAttribute('role', 'switch');
			chk.setAttribute('aria-checked', chk.checked ? 'true' : 'false');
			if (!chk.getAttribute('aria-label')) {
				chk.setAttribute('aria-label', rawLabel || (isDiff ? L('双频合一', 'Unified Wi-Fi') : L('开关', 'Switch')));
			}
			if (title && chk.id && !title.getAttribute('for')) title.setAttribute('for', chk.id);
			var sw = row.querySelector('label.switch');
			if (sw) sw.setAttribute('aria-hidden', 'true');
		} else if (title) {
			var fieldInput = row.querySelector('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), select, textarea');
			if (fieldInput && fieldInput.id && !title.getAttribute('for')) title.setAttribute('for', fieldInput.id);
		}

		var desc = row.querySelector('.cbi-value-description');
		if (desc) {
			var dt = (desc.textContent || '').replace(/^\s*\*+\s*/, '').trim();
			if (dt !== (desc.textContent || '').trim()) desc.textContent = dt;
		}

		if (isDiff && title) {
			row.classList.add('wl-row-unify');
			var ic = icon('link');
			ic.className = 'wl-ico wl-unify-ico';
			title.insertBefore(ic, title.firstChild);
		}

		preparePassword(row);
		prepareAdvanced(row);
	}

	/* ---------- band summaries ------------------------------------------- */
	var MODE_LABELS = { '11be': 'Wi-Fi 7', '11ax': 'Wi-Fi 6', '11ac': 'Wi-Fi 5', '11n': 'Wi-Fi 4', '11a': 'Wi-Fi 5', '11g': 'Wi-Fi 3', '11b': 'Wi-Fi 1' };
	var SEC_LABELS = {
		none: L('开放网络', 'Open'),
		psk: 'WPA',
		psk2: 'WPA2',
		'psk-mixed': 'WPA/WPA2',
		sae: 'WPA3',
		'sae-mixed': 'WPA2/WPA3'
	};
	var bandMetaCache = [{}, {}];
	function readSelectMeta(lane) {
		var cache = bandMetaCache[lane];
		function pick(suffix) {
			var r = rowBySuffix(suffix);
			if (!r) return null;
			var s = r.querySelector('select');
			if (!s) return null;
			return { value: s.value, text: (s.options[s.selectedIndex] || {}).text || '' };
		}
		var hw = pick('-hwmode_g1_radio' + lane);
		if (hw) cache.mode = MODE_LABELS[hw.value] || hw.text.replace(/\(.*$/, '').trim();
		var ch = pick('-channel_g1_radio' + lane);
		if (ch) cache.channel = ch.value === 'auto' ? L('自动信道', 'Auto channel') : L('信道 ', 'Channel ') + ch.value;
		var bw = pick('-htmode_g1_radio' + lane);
		if (bw) cache.bw = bw.value + ' MHz';
		return cache;
	}
	function updateSummaries() {
		var uniOn = null, uniName = null;
		var uniChkRow = rowBySuffix('-disabled_wlan');
		if (uniChkRow) {
			var uc = uniChkRow.querySelector('input.cbi-input-checkbox');
			if (uc) uniOn = !!uc.checked;
		}
		var uniSsidRow = rowBySuffix('-ssid_wlan');
		if (uniSsidRow) {
			var ui = uniSsidRow.querySelector('input.cbi-input-text, input[type="text"]');
			if (ui) uniName = ui.value;
		}
		for (var lane = 0; lane < 2; lane++) {
			var card = bandCards[lane];
			var summary = card._wlSummary;
			var ssidEl = card._wlSsid;
			var stateEl = card._wlState;
			var swRow = rowBySuffix('-disabled_g1_wlan' + lane);
			var chk = swRow ? swRow.querySelector('input.cbi-input-checkbox') : null;
			var ssidRow = rowBySuffix('-ssid_g1_wlan' + lane);
			var ssidInput = ssidRow ? ssidRow.querySelector('input.cbi-input-text, input[type="text"]') : null;
			var on = chk ? chk.checked : (uniOn != null ? uniOn : true);
			var name = ssidInput ? ssidInput.value : (uniName != null ? uniName : '');
			if (!name) name = L('未设置名称', 'No SSID');
			if (ssidEl.textContent !== name) ssidEl.textContent = name;
			var stateText = on ? cfg.msgOn : cfg.msgOff;
			if (stateEl.textContent !== stateText) stateEl.textContent = stateText;
			stateEl.setAttribute('data-on', on ? 'true' : 'false');
			summary.setAttribute('data-on', on ? 'true' : 'false');
			if (heroChips[lane]) {
				heroChips[lane].label.textContent = (lane === 0 ? '2.4 GHz' : '5 GHz') + ' · ' + stateText;
				heroChips[lane].chip.setAttribute('data-on', on ? 'true' : 'false');
			}
			var chips = card._wlChips;
			var encRow = rowBySuffix('-encryption_g1_wlan' + lane);
			var encSel = encRow ? encRow.querySelector('select') : null;
			var sec = '';
			if (encSel) {
				sec = SEC_LABELS[encSel.value] || ((encSel.options[encSel.selectedIndex] || {}).text || '').replace(/^.*?\(/, '').replace(/\)$/, '');
			}
			chips.security.textContent = sec;
			chips.security.hidden = !sec;
			var meta = readSelectMeta(lane);
			chips.mode.textContent = meta.mode || '';
			chips.mode.hidden = !meta.mode;
			chips.channel.textContent = meta.channel || '';
			chips.channel.hidden = !meta.channel;
			chips.bw.textContent = meta.bw || '';
			chips.bw.hidden = !meta.bw;
		}
	}

	/* ---------- layout ---------------------------------------------------- */
	function layout() {
		var rows = [];
		var kids = section.children;
		for (var i = 0; i < kids.length; i++) {
			var el = kids[i];
			if (el.nodeType === 1 && el.classList.contains('cbi-value')) rows.push(el);
		}
		var has0 = false, has1 = false;
		for (var j = 0; j < rows.length; j++) {
			if (endsWith(rows[j].id, '-disabled_g1_wlan0')) has0 = true;
			else if (endsWith(rows[j].id, '-disabled_g1_wlan1')) has1 = true;
		}
		var split = has0 && has1;
		section.classList.toggle('wl-split', split);
		section.classList.toggle('wl-unified', !split);
		grid.setAttribute('data-mode', split ? 'split' : 'unified');

		var lane = '';
		var prevDiv = false;
		var advOn = { '0': false, '1': false };
		var advFirst = { '0': null, '1': null, u: null };
		var advLast = { '0': null, '1': null, u: null };
		function clearAdvClasses(row) {
			row.classList.remove('wl-adv-item', 'wl-adv-first', 'wl-adv-last');
		}
		function markAdv(row, key) {
			row.classList.add('wl-adv-item');
			if (!advFirst[key]) {
				advFirst[key] = row;
				row.classList.add('wl-adv-first');
			}
			advLast[key] = row;
		}
		var uniAdvOn = false;
		for (var k = 0; k < rows.length; k++) {
			var row = rows[k];
			if (!prepared.has(row)) {
				prepareRow(row);
				prepared.add(row);
			}
			var isDivider = row.classList.contains('wl-row-divider');
			var isDiff = endsWith(row.id, '-diff_2_4_wlan');
			var isAdvToggle = row.classList.contains('wl-row-adv');
			if (isDivider) {
				row.slot = split ? 'wl-hidden' : '';
				row.classList.remove('wl-sep');
				row.classList.remove('wl-lane-start');
				clearAdvClasses(row);
				if (!split) prevDiv = true;
				continue;
			}
			if (!split) {
				row.slot = isDiff ? 'unify' : '';
				row.classList.toggle('wl-sep', !isDiff && !prevDiv);
				row.classList.remove('wl-lane-start');
				prevDiv = false;
				clearAdvClasses(row);
				if (isDiff) uniAdvOn = false;
				if (isAdvToggle) {
					uniAdvOn = true;
				} else if (uniAdvOn) {
					markAdv(row, 'u');
				}
				continue;
			}
			prevDiv = false;
			if (endsWith(row.id, '-disabled_g1_wlan0')) lane = '0';
			else if (endsWith(row.id, '-disabled_g1_wlan1')) lane = '1';
			if (isDiff) {
				row.slot = 'unify';
				row.classList.remove('wl-sep');
				clearAdvClasses(row);
			} else if (lane) {
				row.slot = 'band-' + lane;
				var isStart = endsWith(row.id, '-disabled_g1_wlan' + lane);
				row.classList.toggle('wl-sep', !isStart);
				row.classList.toggle('wl-lane-start', isStart);
				clearAdvClasses(row);
				if (isStart) advOn[lane] = false;
				if (isAdvToggle) advOn[lane] = true;
				else if (advOn[lane]) markAdv(row, lane);
			} else {
				row.slot = '';
				row.classList.remove('wl-sep');
				clearAdvClasses(row);
			}
		}
		if (advLast['0']) advLast['0'].classList.add('wl-adv-last');
		if (advLast['1']) advLast['1'].classList.add('wl-adv-last');
		if (advLast.u) advLast.u.classList.add('wl-adv-last');
		updateSummaries();
	}

	/* ---------- channel / bandwidth linkage ------------------------------- */
	function snapshotOptions(sel) {
		if (!sel._wlOptions) {
			var arr = [];
			for (var i = 0; i < sel.options.length; i++) {
				arr.push({
					value: sel.options[i].value,
					label: sel.options[i].text,
					defaultSelected: !!sel.options[i].defaultSelected
				});
			}
			sel._wlOptions = arr;
		}
		return sel._wlOptions;
	}
	function applyOptions(sel, allowed, curVal) {
		var all = snapshotOptions(sel);
		var allow = {};
		for (var i = 0; i < allowed.length; i++) allow[allowed[i]] = true;
		var kept = [];
		for (var j = 0; j < all.length; j++) {
			if (allow[all[j].value]) kept.push(all[j]);
		}
		if (!kept.length) kept = all.slice();
		while (sel.options.length) sel.remove(0);
		for (var k = 0; k < kept.length; k++) {
			var opt = document.createElement('option');
			opt.value = kept[k].value;
			opt.textContent = kept[k].label;
			if (kept[k].defaultSelected) opt.defaultSelected = true;
			sel.appendChild(opt);
		}
		var found = false;
		if (curVal != null && curVal !== '') {
			for (var m = 0; m < kept.length; m++) {
				if (kept[m].value === curVal) { found = true; break; }
			}
		}
		if (found) sel.value = curVal;
		else if (kept.length) sel.value = kept[kept.length - 1].value;
	}
	function isBand4Channel(v) {
		var n = parseInt(v, 10);
		return !isNaN(n) && n >= 149 && n <= 165;
	}
	function is2gChannel(v) {
		var n = parseInt(v, 10);
		return !isNaN(n) && n >= 1 && n <= 14;
	}
	function is5gChannel(v) {
		var n = parseInt(v, 10);
		return !isNaN(n) && n >= 36;
	}
	function bandSelectFor(chSel) {
		if (!chSel || !chSel.id) return null;
		return document.getElementById(chSel.id.replace('channel_', 'band_'));
	}
	function currentFreq(chSel) {
		var b = bandSelectFor(chSel);
		if (!b) return '';
		return b.value === '2g' ? '2' : '5';
	}
	function refreshChannel(chSel) {
		if (!chSel) return;
		var bandSel = bandSelectFor(chSel);
		if (!bandSel) return;
		var all = snapshotOptions(chSel);
		var is2g = bandSel.value === '2g';
		var allowed = [];
		for (var i = 0; i < all.length; i++) {
			var v = all[i].value;
			if (v === 'auto') allowed.push(v);
			else if (is2g && is2gChannel(v)) allowed.push(v);
			else if (!is2g && is5gChannel(v)) allowed.push(v);
		}
		applyOptions(chSel, allowed, chSel.value);
	}
	function refreshBandwidth(chSel, bwSel) {
		if (!chSel || !bwSel) return;
		var all = snapshotOptions(bwSel);
		var chVal = String(chSel.value);
		var freq = currentFreq(chSel);
		var allowed = [];
		for (var i = 0; i < all.length; i++) allowed.push(all[i].value);
		if (freq === '2') {
			allowed = allowed.filter(function (v) { return v === '20' || v === '40'; });
		}
		if (chVal === '165') allowed = ['20'];
		else if (isBand4Channel(chVal)) {
			allowed = allowed.filter(function (v) { return v !== '160'; });
		}
		applyOptions(bwSel, allowed, bwSel.value);
	}
	function refreshAll() {
		var chs = section.querySelectorAll('select[id*="channel_"]');
		for (var i = 0; i < chs.length; i++) {
			var chSel = chs[i];
			var bwSel = document.getElementById(chSel.id.replace('channel_', 'htmode_'));
			if (!bwSel) continue;
			refreshChannel(chSel);
			refreshBandwidth(chSel, bwSel);
		}
	}

	/* ---------- events ---------------------------------------------------- */
	section.addEventListener('input', function (ev) {
		var t = ev.target;
		if (t && t.type !== 'checkbox' && t.type !== 'radio') markDirty();
		updateSummaries();
	}, true);

	section.addEventListener('change', function (ev) {
		var t = ev.target;
		if (!t) return;
		if (t.type === 'checkbox' || t.type === 'radio' || t.tagName === 'SELECT') markDirty();
		if (t.type === 'checkbox' && endsWith(t.id, '-diff_2_4_wlan')) clearAdvCache();
		syncSwitchStates();
		updateSummaries();
		if (t.tagName === 'SELECT' && t.id) {
			if (t.id.indexOf('channel_') !== -1) {
				refreshBandwidth(t, document.getElementById(t.id.replace('channel_', 'htmode_')));
			} else if (t.id.indexOf('band_') !== -1) {
				var chSel = document.getElementById(t.id.replace('band_', 'channel_'));
				refreshChannel(chSel);
				refreshBandwidth(chSel, document.getElementById(t.id.replace('band_', 'htmode_')));
			}
		}
	}, true);

	var resetBtn = actions ? actions.querySelector('#wifiReset') : null;
	var saveBtn = actions ? actions.querySelector('#btn-save') : null;
	function prepareActionButton(btn, iconName) {
		if (!btn) return null;
		var label = btn.querySelector('.wl-btn-label');
		if (!label) {
			var text = (btn.textContent || '').replace(/\s+/g, ' ').trim();
			while (btn.firstChild) btn.removeChild(btn.firstChild);
			var ic = icon(iconName);
			ic.className = 'wl-ico wl-btn-ico';
			label = document.createElement('span');
			label.className = 'wl-btn-label';
			label.textContent = text;
			btn.appendChild(ic);
			btn.appendChild(label);
		}
		return label;
	}
	prepareActionButton(resetBtn, 'reset');
	var saveLabelEl = prepareActionButton(saveBtn, 'check');
	if (resetBtn) {
		resetBtn.addEventListener('click', function () {
			if (!window.confirm(cfg.msgReset)) return;
			clearDirty();
			form.reset();
			window.setTimeout(function () {
				clearAdvCache();
				bandMetaCache[0] = {};
				bandMetaCache[1] = {};
				var inv = form.querySelectorAll('.cbi-input-invalid');
				for (var i = 0; i < inv.length; i++) inv[i].classList.remove('cbi-input-invalid');
				for (var a = 0; a < advResetters.length; a++) advResetters[a]();
				for (var p = 0; p < passwordResetters.length; p++) passwordResetters[p]();
				if (typeof window.cbi_d_update === 'function') window.cbi_d_update();
				syncAdvanced();
				layout();
				syncSwitchStates();
				refreshAll();
			}, 0);
		});
	}
	if (saveBtn) {
		var saveLabel = saveLabelEl ? saveLabelEl.textContent : saveBtn.textContent;
		saveBtn.addEventListener('click', function () {
			if (typeof window.cbi_validate_form === 'function' && !window.cbi_validate_form(form, cfg.msgCheck)) {
				var inv = form.querySelector('.cbi-input-invalid');
				if (inv) {
					if (inv.scrollIntoView) {
						try { inv.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { inv.scrollIntoView(); }
					}
					try { inv.focus({ preventScroll: true }); } catch (e2) { inv.focus(); }
				}
				return;
			}
			if (!window.confirm(cfg.msgSave)) return;
			saveBtn.disabled = true;
			if (resetBtn) resetBtn.disabled = true;
			if (saveLabelEl) saveLabelEl.textContent = cfg.msgSaving; else saveBtn.textContent = cfg.msgSaving;
			saveBtn.classList.add('is-busy');
			clearDirty();
			/* Mirror the vendor nradio_ajax_submit flow: POST the serialized form
			   with cbi.apply=1 (commit + on_after_commit -> send_config), then reload. */
			var params;
			try {
				params = new URLSearchParams();
				new FormData(form).forEach(function (v, k) { params.append(k, v); });
				params.append('cbi.apply', '1');
			} catch (e3) {
				saveBtn.disabled = false;
				if (resetBtn) resetBtn.disabled = false;
				if (saveLabelEl) saveLabelEl.textContent = saveLabel; else saveBtn.textContent = saveLabel;
				saveBtn.classList.remove('is-busy');
				markDirty();
				window.alert(cfg.msgError);
				return;
			}
			var action = form.getAttribute('action') || window.location.pathname;
			fetch(action, {
				method: 'POST',
				credentials: 'same-origin',
				headers: {
					'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
					'X-Requested-With': 'XMLHttpRequest'
				},
				body: params.toString()
			}).then(function (res) {
				if (!res.ok) throw new Error('HTTP ' + res.status);
				return res.text();
			}).then(function (html) {
				if (html && /Failed to execute|Internal Server Error|stack traceback/i.test(html)) {
					throw new Error('apply-failed');
				}
				window.location.reload();
			}).catch(function () {
				if (!document.documentElement.contains(saveBtn)) return;
				saveBtn.disabled = false;
				if (resetBtn) resetBtn.disabled = false;
				if (saveLabelEl) saveLabelEl.textContent = saveLabel; else saveBtn.textContent = saveLabel;
				saveBtn.classList.remove('is-busy');
				markDirty();
				window.alert(cfg.msgError);
			});
		});
	}

	/* ---------- boot ------------------------------------------------------ */
	section.addEventListener('cbi-update', function () {
		layout();
		refreshAll();
	});
	document.addEventListener('cbi-update', function () {
		layout();
		refreshAll();
	});
	new MutationObserver(function () { layout(); }).observe(section, { childList: true });
	layout();
	refreshAll();
	window.setTimeout(function () {
		layout();
		refreshAll();
	}, 0);
})();
