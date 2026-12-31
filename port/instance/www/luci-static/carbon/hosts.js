/* Carbon — hostnames page polish (10086 instance).
   Enhances the stock LuCI dhcp "domain" CBI table (admin/network/hosts)
   without touching its submit, validation or add/remove flow. */
(function () {
	'use strict';

	var view = document.getElementById('view');
	var fieldset = document.getElementById('cbi-dhcp-domain');
	var map = document.getElementById('cbi-dhcp');
	if (!view || !fieldset || !map) return;
	var form = fieldset.closest ? fieldset.closest('form') : null;
	if (!form || view.querySelector('.hb-head')) return;

	var htmlLang = (document.documentElement.getAttribute('lang') || '').toLowerCase();
	var zh = htmlLang.indexOf('zh') === 0 ||
		document.body.classList.contains('lang_zh-cn') ||
		document.body.classList.contains('lang_zh_cn');
	function L(z, e) { return zh ? z : e; }

	/* ---------- tiny inline icons ---------------------------------------- */
	var ICONS = {
		globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14.3 14.3 0 0 1 0 18 14.3 14.3 0 0 1 0-18Z"/>',
		arrow: '<path d="M7 17 17 7"/><path d="M8 7h9v9"/>',
		server: '<rect x="3" y="4" width="18" height="6" rx="2"/><rect x="3" y="14" width="18" height="6" rx="2"/><path d="M7 7h.01"/><path d="M7 17h.01"/>',
		tag: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
		plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
		trash: '<path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/>',
		check: '<path d="M20 6 9 17l-5-5"/>',
		save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M7 3v6h9"/><path d="M7 21v-7h10v7"/>',
		reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'
	};
	function icon(name) {
		var span = document.createElement('span');
		span.className = 'hb-ico';
		span.setAttribute('aria-hidden', 'true');
		span.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" focusable="false">' + ICONS[name] + '</svg>';
		return span;
	}
	function el(tag, cls, text) {
		var n = document.createElement(tag);
		if (cls) n.className = cls;
		if (text != null) n.textContent = text;
		return n;
	}

	/* Replace an <input type=submit|button> with a <button> carrying the same
	   name/value/id/onclick so CBI sees an identical POST, but with an icon and
	   a wrap-friendly label. */
	function toButton(input, iconName, extraCls) {
		if (!input) return null;
		if (input.dataset && input.dataset.hbBtn === '1') return input;
		var btn = document.createElement('button');
		var kind = (input.getAttribute('type') || 'submit').toLowerCase();
		btn.type = (kind === 'button' || kind === 'reset') ? kind : 'submit';
		if (input.name) btn.name = input.name;
		btn.value = input.value != null ? input.value : (input.getAttribute('value') || '');
		if (input.id) btn.id = input.id;
		var cls = (input.className || '').replace(/\s+/g, ' ').trim();
		btn.className = cls;
		if (extraCls) btn.className = (btn.className + ' ' + extraCls).trim();
		btn.setAttribute('data-hb-btn', '1');
		var onclick = input.getAttribute('onclick');
		if (onclick) btn.setAttribute('onclick', onclick);
		var title = input.getAttribute('title');
		if (title) btn.title = title;
		var alt = input.getAttribute('alt');
		if (alt) btn.setAttribute('aria-label', alt);
		if (iconName) btn.appendChild(icon(iconName));
		btn.appendChild(el('span', 'hb-btn-label', input.value || input.getAttribute('value') || ''));
		if (input.parentNode) input.parentNode.replaceChild(btn, input);
		return btn;
	}

	/* ---------- hero heading --------------------------------------------- */
	var stockTitle = map.querySelector('h2[name="content"]') || map.querySelector('h2');
	var headingText = stockTitle ? (stockTitle.textContent || '').replace(/\s+/g, ' ').trim() : '';
	if (!headingText) headingText = L('主机名', 'Hostnames');

	var head = el('div', 'hb-head');
	var headMain = el('div', 'hb-head-main');
	var heroIco = icon('globe');
	heroIco.className = 'hb-ico hb-hero-ico';
	var heroText = el('div', 'hb-hero-text');
	heroText.appendChild(el('h1', 'hb-title', headingText));
	heroText.appendChild(el('p', 'hb-sub', L('管理局域网设备的静态主机名与 IP 地址映射', 'Manage static hostname and IP address mappings for your LAN')));

	var chipRow = el('div', 'hb-hero-chips');
	function makeChip(tone, label) {
		var chip = el('span', 'hb-hero-chip');
		chip.setAttribute('data-tone', tone);
		var dot = el('span', 'hb-hero-dot');
		dot.setAttribute('aria-hidden', 'true');
		var text = el('span', '', label);
		chip.appendChild(dot);
		chip.appendChild(text);
		chipRow.appendChild(chip);
		return { chip: chip, label: text };
	}
	var chipCount = makeChip('off', L('0 条主机记录', '0 host records'));
	makeChip('green', L('静态 DNS 解析', 'Static DNS resolution'));
	var chipDisc = makeChip('accent', '');
	chipDisc.chip.hidden = true;
	heroText.appendChild(chipRow);
	headMain.appendChild(heroIco);
	headMain.appendChild(heroText);
	head.appendChild(headMain);

	var linkHref = '/cgi-bin/luci/admin/network/dhcp';
	if (/\/hosts\/?$/.test(window.location.pathname)) linkHref = window.location.pathname.replace(/\/hosts\/?$/, '/dhcp');
	var link = el('a', 'hb-head-link');
	link.href = linkHref;
	link.appendChild(el('span', '', L('DHCP / DNS 设置', 'DHCP / DNS settings')));
	var linkArrow = icon('arrow');
	linkArrow.className = 'hb-ico hb-link-arrow';
	link.appendChild(linkArrow);
	var headSide = el('div', 'hb-head-side');
	headSide.appendChild(link);
	head.appendChild(headSide);
	form.parentNode.insertBefore(head, form);

	/* ---------- section card header -------------------------------------- */
	var legend = fieldset.querySelector(':scope > legend') || fieldset.querySelector('legend');
	var descr = fieldset.querySelector(':scope > .cbi-section-descr') || fieldset.querySelector('.cbi-section-descr');
	var createWrap = fieldset.querySelector('.cbi-section-create');
	var addBtn = fieldset.querySelector('input.cbi-button-add, button.cbi-button-add');
	addBtn = toButton(addBtn, 'plus', 'hb-add-btn');
	var cardHead = el('div', 'hb-card-head');
	var cardIco = icon('server');
	cardIco.className = 'hb-ico hb-card-ico';
	var cardText = el('div', 'hb-card-text');
	var legendText = legend ? (legend.textContent || '').replace(/\s+/g, ' ').trim() : '';
	cardText.appendChild(el('h2', 'hb-card-title', legendText || L('主机目录', 'Host entries')));
	cardText.appendChild(el('p', 'hb-card-sub', L('为主机指定固定 IP，局域网内即可通过主机名访问', 'Pin a hostname to a fixed IP address and reach it by name on your LAN')));
	cardHead.appendChild(cardIco);
	cardHead.appendChild(cardText);
	if (createWrap) {
		createWrap.classList.add('hb-create');
		cardHead.appendChild(createWrap);
	}
	fieldset.insertBefore(cardHead, fieldset.firstChild);
	if (legend) legend.classList.add('hb-sr-only');
	if (descr) {
		if (createWrap || !(descr.textContent || '').trim()) descr.remove();
		else descr.classList.add('hb-sr-only');
	}

	/* ---------- table / rows --------------------------------------------- */
	var table = fieldset.querySelector('table.cbi-section-table');
	var actions = form.querySelector(':scope > .cbi-page-actions') || view.querySelector('.cbi-page-actions');
	var dirtyEl = null;
	if (actions) {
		dirtyEl = el('span', 'hb-dirty', L('有未保存的更改', 'Unsaved changes'));
		dirtyEl.hidden = true;
		actions.insertBefore(dirtyEl, actions.firstChild);
		var actApply = actions.querySelector('#sub-cbi-sapply-btn, input.cbi-button-apply, button.cbi-button-apply');
		if (actApply) toButton(actApply, 'check', 'hb-act hb-act-apply');
		var actSave = actions.querySelector('input.cbi-button-save, button.cbi-button-save');
		if (actSave) toButton(actSave, 'save', 'hb-act hb-act-save');
		var actReset = actions.querySelector('input.cbi-button-reset, button.cbi-button-reset');
		if (actReset) toButton(actReset, 'reset', 'hb-act hb-act-reset');
	}

	function labelsFromHead() {
		var out = { host: L('主机名', 'Hostname'), ip: L('IP 地址', 'IP address') };
		if (!table) return out;
		var ths = table.querySelectorAll('thead th');
		if (ths[0] && (ths[0].textContent || '').trim()) out.host = ths[0].textContent.replace(/\s+/g, ' ').trim();
		if (ths[1] && (ths[1].textContent || '').trim()) out.ip = ths[1].textContent.replace(/\s+/g, ' ').trim();
		return out;
	}

	function enhanceSelect(sel, ipLabel) {
		if (!sel) return;
		sel.setAttribute('aria-label', ipLabel);
		var ph = L('选择已发现的设备，或自定义…', 'Pick a discovered device, or custom…');
		var first = sel.options.length ? sel.options[0] : null;
		if (first && first.value === '' && !(first.textContent || '').trim() && first.textContent !== ph) {
			first.textContent = ph;
		}
		if (sel.selectedIndex >= 0 && sel.options[sel.selectedIndex]) {
			sel.title = sel.options[sel.selectedIndex].textContent || '';
		}
	}

	function enhanceRow(row, labels) {
		var cells = row.children;
		if (cells.length < 2) return;
		cells[0].setAttribute('data-label', labels.host);
		cells[1].setAttribute('data-label', labels.ip);

		var nameInput = cells[0].querySelector('input.cbi-input-text') || cells[0].querySelector('input[type="text"]');
		if (nameInput) {
			if (!nameInput.placeholder) nameInput.placeholder = L('例如：living-room-tv', 'e.g. living-room-tv');
			nameInput.setAttribute('aria-label', labels.host);
			nameInput.setAttribute('autocomplete', 'off');
			nameInput.setAttribute('autocapitalize', 'off');
			nameInput.setAttribute('spellcheck', 'false');
		}
		var ipInput = cells[1].querySelector('input.cbi-input-text') || cells[1].querySelector('input[type="text"]');
		if (ipInput) {
			if (!ipInput.placeholder) ipInput.placeholder = L('例如：192.168.66.50', 'e.g. 192.168.66.50');
			ipInput.setAttribute('aria-label', labels.ip);
			ipInput.setAttribute('autocomplete', 'off');
			ipInput.setAttribute('spellcheck', 'false');
		}
		enhanceSelect(cells[1].querySelector('select.cbi-input-select') || cells[1].querySelector('select'), labels.ip);
		var del = row.querySelector('input.cbi-button-remove, button.cbi-button-remove') ||
			(cells[2] && cells[2].querySelector('input[type="submit"], button.cbi-button-remove'));
		del = toButton(del, 'trash', 'hb-del-btn');
		if (del) {
			del.setAttribute('aria-label', L('删除主机记录', 'Delete host entry'));
			if (!del.title) del.title = del.value || L('删除', 'Delete');
		}
	}

	function renderEmpty(td) {
		if (td.dataset && td.dataset.hbEmpty === '1') return;
		td.dataset.hbEmpty = '1';
		if (td.parentNode) td.parentNode.classList.add('hb-empty-row');
		while (td.firstChild) td.removeChild(td.firstChild);
		var wrap = el('div', 'hb-empty');
		var art = el('div', 'hb-empty-art');
		var eico = icon('tag');
		eico.className = 'hb-ico hb-empty-ico';
		art.appendChild(eico);
		wrap.appendChild(art);
		wrap.appendChild(el('h3', 'hb-empty-title', L('还没有主机记录', 'No host entries yet')));
		wrap.appendChild(el('p', 'hb-empty-desc', L('添加一条记录，为局域网设备指定固定 IP 地址，之后就可以用主机名访问它。', 'Add an entry to pin a hostname to a fixed IP address, then reach the device by name on your LAN.')));
		var example = el('div', 'hb-empty-example');
		example.appendChild(el('span', 'hb-example-label', L('示例', 'Example')));
		example.appendChild(el('code', '', 'living-room-tv'));
		example.appendChild(el('span', 'hb-example-arrow', '→'));
		example.appendChild(el('code', '', '192.168.66.50'));
		wrap.appendChild(example);
		var cta = el('button', 'hb-cta');
		cta.type = 'button';
		var ctaIco = icon('plus');
		ctaIco.className = 'hb-ico hb-cta-ico';
		cta.appendChild(ctaIco);
		cta.appendChild(el('span', '', L('添加第一条记录', 'Add the first entry')));
		cta.addEventListener('click', function () {
			if (addBtn) addBtn.click();
		});
		wrap.appendChild(cta);
		td.appendChild(wrap);
	}

	function getRows() {
		if (!table) return [];
		return Array.prototype.slice.call(table.querySelectorAll('tr.cbi-section-table-row'));
	}

	function updateChips() {
		var count = 0;
		var rows = getRows();
		for (var i = 0; i < rows.length; i++) {
			var row = rows[i];
			if (row.querySelector('td[colspan]')) continue;
			var n = row.querySelector('input.cbi-input-text[id$=".name"]');
			var p = row.querySelector('input.cbi-input-text[id$=".ip"]');
			var nv = n ? n.value.trim() : '';
			var pv = p ? p.value.trim() : '';
			if (nv || pv) count++;
		}
		chipCount.label.textContent = L(count + ' 条主机记录', count + (count === 1 ? ' host record' : ' host records'));
		chipCount.chip.setAttribute('data-tone', count > 0 ? 'on' : 'off');
		var discovered = 0;
		if (table) {
			var choiceEl = table.querySelector('input[data-choices]');
			if (choiceEl) {
				try {
					var parsed = JSON.parse(choiceEl.getAttribute('data-choices'));
					if (parsed && parsed[0] && parsed[0].length) discovered = parsed[0].length;
				} catch (e) { discovered = 0; }
			}
		}
		if (discovered > 0) {
			chipDisc.label.textContent = L(discovered + ' 台设备可快速选择', discovered === 1 ? '1 device ready to pick' : discovered + ' devices ready to pick');
			chipDisc.chip.hidden = false;
		} else {
			chipDisc.chip.hidden = true;
		}
	}

	function enhanceAll() {
		if (!table) return;
		var labels = labelsFromHead();
		var rows = getRows();
		var emptyTd = null, realRows = 0;
		for (var i = 0; i < rows.length; i++) {
			var row = rows[i];
			var spanCell = row.querySelector('td[colspan]');
			if (spanCell) {
				if (!emptyTd) emptyTd = spanCell;
				continue;
			}
			enhanceRow(row, labels);
			realRows++;
		}
		table.classList.toggle('is-empty', realRows === 0);
		if (emptyTd) renderEmpty(emptyTd);
		updateChips();
	}

	/* ---------- unsaved-changes pill ------------------------------------- */
	var baseline = null;
	function takeSnapshot() {
		baseline = {};
		var inputs = form.querySelectorAll('#cbi-dhcp-domain input.cbi-input-text');
		for (var i = 0; i < inputs.length; i++) {
			if (inputs[i].id) baseline[inputs[i].id] = inputs[i].value;
		}
	}
	function updateDirty() {
		if (!dirtyEl || !baseline) return;
		var dirty = false;
		for (var id in baseline) {
			if (!Object.prototype.hasOwnProperty.call(baseline, id)) continue;
			var field = document.getElementById(id);
			if (field && field.value !== baseline[id]) { dirty = true; break; }
		}
		dirtyEl.hidden = !dirty;
	}

	form.addEventListener('input', function (ev) {
		var t = ev.target;
		if (!t || !t.closest || !t.closest('#cbi-dhcp-domain')) return;
		updateChips();
		updateDirty();
	});
	form.addEventListener('change', function (ev) {
		var t = ev.target;
		if (!t || !t.closest || !t.closest('#cbi-dhcp-domain')) return;
		if (t.tagName === 'SELECT' && t.options && t.selectedIndex >= 0) {
			t.title = t.options[t.selectedIndex].textContent || '';
		}
		updateChips();
		updateDirty();
	});

	/* ---------- dynamic rows (combobox re-created on blur) ---------------- */
	var pending = false;
	function schedule() {
		if (pending) return;
		pending = true;
		var run = function () {
			pending = false;
			enhanceAll();
			updateDirty();
		};
		if (window.requestAnimationFrame) window.requestAnimationFrame(run);
		else window.setTimeout(run, 30);
	}
	if (table && window.MutationObserver) {
		var mo = new MutationObserver(schedule);
		mo.observe(table, { childList: true, subtree: true });
	}

	enhanceAll();
	takeSnapshot();
	updateDirty();
})();
