(function () {
	const CONFIG_URL = 'https://baascycling-v2.baascycling.workers.dev/config';
	const APPLICATION_URL = 'https://baascycling-v2.baascycling.workers.dev/lease-application';
	const PARENT_OF = {
		tubes: 'tyres',
		'logo-color': 'frame',
		'hub-selection': 'wheels',
		'decal-color': 'wheels',
		finish: 'wheels',
	};
	const PARENT_OPTION_FILTER = ['logo-color', 'hub-selection', 'decal-color', 'finish'];
	const SKIP_GROUPS = { families: 1, buildTypes: 1, 'build-types': 1, essentials: 1 };
	const REF_KEY = 'baas-lease-referentie';

	function parseSearch(search) {
		const q = String(search || '').split('#')[0];
		const raw = q.startsWith('?') ? q.slice(1) : q;
		return new URLSearchParams(raw.replace(/\?/g, '&'));
	}

	function idsFromParams(params, groupId, multi) {
		const repeated = params.getAll(groupId).flatMap((v) =>
			String(v)
				.split(',')
				.map((s) => s.trim())
				.filter(Boolean),
		);
		if (multi || groupId === 'add-ons') return repeated;
		return repeated.length ? [repeated[0]] : [];
	}

	function optionsForModel(group, modelId) {
		if (!group || !group.options) return [];
		const opts = group.options[modelId] || group.options[String(modelId).toLowerCase()] || [];
		if (opts.length) return opts;
		if (group.id === 'families' || group.id === 'essentials' || group.id === 'buildTypes' || group.id === 'build-types') {
			const keys = Object.keys(group.options);
			for (let i = 0; i < keys.length; i++) {
				if (group.options[keys[i]] && group.options[keys[i]].length) return group.options[keys[i]];
			}
		}
		return [];
	}

	function findOption(opts, key) {
		const k = String(key);
		return opts.find((o) => o.id === k || o.slug === k || String(o.cmsId || '') === k);
	}

	function optionImage(o, field) {
		if (!o) return '';
		const raw = field === 'image2' ? o.image2 : o.image;
		if (!raw) return '';
		if (typeof raw === 'string') return raw;
		if (raw && raw.url) return String(raw.url);
		return '';
	}

	function canonicalModelId(config, raw) {
		const map = {};
		function register(key, canonical) {
			if (key == null || key === '') return;
			map[String(key)] = canonical;
			map[String(key).toLowerCase()] = canonical;
		}
		(config.variants || []).forEach((v) => {
			const slug = String(v.slug || v.id);
			register(v.id, slug);
			register(v.slug, slug);
			register(v.cmsId, slug);
		});
		const buildGroup = (config.groups || []).find((g) => g.id === 'buildTypes' || g.id === 'build-types');
		if (buildGroup) {
			optionsForModel(buildGroup, '').forEach((o) => {
				register(o.id, String(o.slug || o.id));
				register(o.slug, String(o.slug || o.id));
				register(o.cmsId, String(o.slug || o.id));
			});
		}
		if (raw && map[raw]) return map[raw];
		if (raw && map[String(raw).toLowerCase()]) return map[String(raw).toLowerCase()];
		return String(raw || (config.variants && config.variants[0] && (config.variants[0].slug || config.variants[0].id)) || '');
	}

	function hasConfigParams(params) {
		if (params.get('m') || params.get('model') || params.get('buildTypes') || params.get('build-types') || params.get('essentials'))
			return true;
		for (const [k, v] of params.entries()) {
			if (
				k === 'i' ||
				k === 'f' ||
				k === 'code' ||
				k === 'omschrijving' ||
				k === 'inkoopprijs' ||
				k === 'qty' ||
				k === 'q' ||
				k === 'quantity'
			)
				continue;
			if (v) return true;
		}
		return false;
	}

	function resolveBuild(config, params) {
		if (!hasConfigParams(params)) return { ok: false, empty: true, lines: [], total: 0, images: [] };
		const buildKey =
			params.get('buildTypes') || params.get('build-types') || params.get('essentials') || params.get('m') || params.get('model') || '';
		const variantId = canonicalModelId(config, buildKey);
		const variant = (config.variants || []).find((v) => v.id === variantId || v.slug === variantId);
		if (!variant) return { ok: false, empty: false, error: 'unknown_variant', lines: [], total: 0, images: [] };

		const selection = { buildTypes: variantId };
		const unresolved = [];
		const lines = [
			{
				groupId: 'buildTypes',
				groupLabel: 'Foundation',
				optionId: String(variant.cmsId || variant.id),
				label: String(variant.label || variant.name || variantId),
				price: Number(variant.basePrice || variant.price || 0),
			},
		];

		const groups = (config.groups || []).slice().sort((a, b) => {
			const ac = PARENT_OF[a.id] ? 1 : 0;
			const bc = PARENT_OF[b.id] ? 1 : 0;
			return ac - bc;
		});

		groups.forEach((g) => {
			if (SKIP_GROUPS[g.id]) return;
			const rawIds = idsFromParams(params, g.id, !!g.multi);
			if (!rawIds.length) return;
			let selectable = optionsForModel(g, variantId).filter((o) => !o.outOfStock);
			if (PARENT_OPTION_FILTER.indexOf(g.id) !== -1) {
				const parentSel = selection[PARENT_OF[g.id]];
				const parentOptionId = String(Array.isArray(parentSel) ? parentSel[0] : parentSel || '');
				selectable = selectable.filter((o) => (o.availableOnRefs || []).some((ref) => String(ref) === parentOptionId));
			}
			const found = [];
			rawIds.forEach((id) => {
				const opt = findOption(selectable, id);
				if (!opt) {
					unresolved.push({ groupId: g.id, id });
					return;
				}
				found.push(opt);
				lines.push({
					groupId: g.id,
					groupLabel: String(g.label || g.id),
					optionId: String(opt.id),
					label: String(opt.label || ''),
					price: Number(opt.price || 0),
					image: optionImage(opt, 'image'),
				});
			});
			if (!found.length) return;
			selection[g.id] = g.multi || g.id === 'add-ons' ? found.map((o) => o.id) : found[0].id;
		});

		const images = ((config.preview && config.preview.layers) || []).flatMap((layer) => {
			const image2 = String(layer).endsWith(':image2');
			const groupId = image2 ? String(layer).slice(0, -':image2'.length) : String(layer);
			const selected = selection[groupId];
			const ids = Array.isArray(selected) ? selected : selected ? [String(selected)] : [];
			const g = (config.groups || []).find((x) => x.id === groupId);
			if (!g) return [];
			const opts = optionsForModel(g, variantId);
			return ids.map((id) => optionImage(findOption(opts, id), image2 ? 'image2' : 'image')).filter(Boolean);
		});

		const total = lines.reduce((sum, line) => sum + (Number(line.price) || 0), 0);
		const qty = parseQty(params.get('qty') || params.get('q') || params.get('quantity'));
		return { ok: unresolved.length === 0, empty: false, variantId, variant, selection, lines, total, qty, images, unresolved };
	}

	function parseQty(raw) {
		const n = Number(raw);
		if (!Number.isFinite(n) || n < 1) return 1;
		return Math.min(5, Math.round(n));
	}

	const MONTHLY_CENTS = [
		12895, 13095, 13195, 13295, 13495, 13595, 13695, 13895, 13995, 14095, 14295, 14395, 14595, 14695, 14795, 14995, 15095, 15195, 15395,
		15495, 15595, 15795, 15895, 15995, 16195, 16295, 16395, 16595, 16695, 16895, 16995, 17095, 17295, 17395, 17495, 17695, 17795, 17895,
		18095, 18195, 18295, 18495, 18595, 18695, 18895, 18995, 19095, 19295, 19395, 19595, 19695, 19795, 19995, 20095, 20195, 20395, 20495,
		20595, 20795, 20895, 20995, 21195, 21295, 21395, 21595, 21695, 21895, 21995, 22095, 22295, 22395, 22495, 22695, 22795, 22895, 23095,
		23195, 23295, 23495, 23595, 23695, 23895, 23995, 24095, 24295, 24395, 24595, 24695, 24795, 24995, 25095, 25195, 25395, 25495, 25595,
		25795, 25895, 25995, 26195, 26295, 26395, 26595, 26695, 26795, 26995, 27095, 27295, 27395, 27495, 27695, 27795, 27895, 28095, 28195,
		28295, 28495, 28595, 28695, 28895, 28995, 29095, 29295, 29395, 29595, 29695, 29795, 29995, 30095, 30195, 30395, 30495, 30595, 30795,
		30895, 30995, 31195, 31295, 31395, 31595, 31695, 31795, 31995, 32095, 32295, 32395, 32495, 32695, 32795, 32895, 33095, 33195, 33295,
		33495, 33595, 33695, 33895, 33995, 34095, 34295, 34395, 34595, 34695, 34795, 34995, 35095, 35195, 35395, 35495, 35595, 35795, 35895,
		35995, 36195, 36295, 36395, 36595, 36695, 36795, 36995, 37095, 37295, 37395, 37495, 37695, 37795, 37895, 38095, 38195, 38295, 38495,
		38595, 38695, 38895, 38995, 39095, 39295, 39395, 39595, 39695, 39795, 39995, 40095, 40195, 40395, 40495, 40595, 40795, 40895, 40995,
		41195, 41295, 41395, 41595, 41695, 41795, 41995, 42095, 42295, 42395, 42495, 42695,
	];
	function monthlyLease(price) {
		const p = Number(price) || 0;
		if (p <= 0) return 0;
		const maxIndex = MONTHLY_CENTS.length - 1;
		const index = p <= 3999 ? 0 : Math.min(maxIndex, Math.ceil((p - 3999) / 50));
		return MONTHLY_CENTS[index] / 100;
	}

	function euro(n) {
		return '€' + new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 0 }).format(Number(n) || 0);
	}

	function euroMonth(n) {
		return (
			new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
				Number(n) || 0,
			) + ''
		);
	}

	function cell(text, className) {
		const el = document.createElement('div');
		el.className = className;
		const span = document.createElement('span');
		span.className = 'cfg-cell__content';
		span.textContent = text;
		el.appendChild(span);
		return el;
	}

	function row(cells) {
		const el = document.createElement('div');
		el.className = 'cfg-row';
		cells.forEach((c) => el.appendChild(c));
		return el;
	}

	function referentie() {
		try {
			let id = sessionStorage.getItem(REF_KEY);
			if (!id) {
				id = crypto.randomUUID();
				sessionStorage.setItem(REF_KEY, id);
			}
			return id;
		} catch {
			return crypto.randomUUID();
		}
	}

	function render(host, result) {
		host.innerHTML = '';
		if (result.empty) {
			const params = parseSearch(window.location.search);
			const stale = params.get('code') || params.get('omschrijving') || params.get('inkoopprijs');
			const modeOnly = params.get('i') || params.get('f');
			host.innerHTML = stale
				? '<div class="baas-lease-msg"><p>Deze pagina kreeg de oude lease-link (met prijs in de URL). Ga terug naar de configurator, accepteer de bijgewerkte library in Webflow, publiceer, en klik opnieuw op Leasen.</p><p><a href="/configurator">Naar de configurator</a></p></div>'
				: modeOnly
					? '<div class="baas-lease-msg"><p>Deze lease-link mist de gekozen fiets. Ga terug naar de configurator, accepteer de bijgewerkte library in Webflow, publiceer, en klik opnieuw op Leasen.</p><p><a href="/configurator">Naar de configurator</a></p></div>'
					: '<div class="baas-lease-msg"><p>Geen configuratie gevonden. Ga terug naar de configurator om een fiets samen te stellen.</p><p><a href="/configurator">Naar de configurator</a></p></div>';
			return;
		}
		if (!result.ok) {
			host.innerHTML =
				'<div class="baas-lease-msg"><p>Deze configuratie is niet meer geldig. Opties of prijzen zijn gewijzigd. Stel de fiets opnieuw samen.</p><p><a href="/configurator">Naar de configurator</a></p></div>';
			return;
		}

		const qty = result.qty || 1;
		const grandTotal = (Number(result.total) || 0) * qty;

		const table = document.createElement('div');
		table.className = 'cfg-root cfg-table cfg-table--summary';
		result.lines.forEach((line, i) => {
			const divider = i === result.lines.length - 1;
			const labelClass = 'cfg-cell cfg-cell--secondary cfg-cell--small' + (divider ? ' cfg-cell--divider' : '');
			const priceClass = 'cfg-cell cfg-cell--small cfg-cell--right' + (divider ? ' cfg-cell--divider' : '');
			table.appendChild(row([cell(line.groupLabel, labelClass), cell(line.label, labelClass), cell(euro(line.price), priceClass)]));
		});
		table.appendChild(
			row([
				cell('Totaalprijs', 'cfg-cell cfg-cell--secondary cfg-cell--small cfg-cell--divider'),
				cell('', 'cfg-cell cfg-cell--secondary cfg-cell--small cfg-cell--divider'),
				cell(euro(grandTotal), 'cfg-cell cfg-cell--small cfg-cell--right cfg-cell--divider'),
			]),
		);
		table.appendChild(
			row([
				cell('Maandelijkse lease vanaf', 'cfg-cell cfg-cell--medium cfg-cell--default'),
				cell('', 'cfg-cell'),
				cell(euroMonth(monthlyLease(grandTotal)), 'cfg-cell cfg-cell--large cfg-cell--right'),
			]),
		);

		const panel = document.createElement('div');
		panel.className = 'baas-lease-accordion__panel';
		panel.id = 'baas-lease-summary-panel';

		if (result.images.length || qty > 1) {
			const preview = document.createElement('div');
			preview.className = 'cfg-preview';
			result.images.forEach((src, i) => {
				const img = document.createElement('img');
				img.className = 'cfg-preview__image';
				img.src = src;
				img.alt = i === 0 ? String((result.variant && (result.variant.label || result.variant.name)) || 'Jouw configuratie') : '';
				img.style.zIndex = String(i + 1);
				preview.appendChild(img);
			});
			if (qty > 1) {
				const qtyEl = document.createElement('div');
				qtyEl.className = 'cfg-qty';
				qtyEl.textContent = String(qty);
				preview.appendChild(qtyEl);
			}
			panel.appendChild(preview);
		}

		const wrap = document.createElement('div');
		wrap.className = 'cfg-summary__table';
		wrap.appendChild(table);
		panel.appendChild(wrap);

		const monthlyLabel = euroMonth(monthlyLease(grandTotal)) + ' /mnd';
		const toggle = document.createElement('button');
		toggle.type = 'button';
		toggle.className = 'baas-lease-accordion__toggle';
		toggle.setAttribute('aria-expanded', 'false');
		toggle.setAttribute('aria-controls', 'baas-lease-summary-panel');

		const label = document.createElement('span');
		label.className = 'baas-lease-accordion__label';
		const title = document.createElement('span');
		title.textContent = 'Order summary';
		label.appendChild(title);
		label.appendChild(chevronDown());

		const price = document.createElement('span');
		price.className = 'baas-lease-accordion__price';
		price.textContent = monthlyLabel;

		toggle.appendChild(label);
		toggle.appendChild(price);

		const accordion = document.createElement('div');
		accordion.className = 'baas-lease-accordion';
		accordion.appendChild(toggle);
		accordion.appendChild(panel);
		toggle.addEventListener('click', () => {
			const open = accordion.classList.toggle('is-open');
			toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
		});
		host.appendChild(accordion);
	}

	function chevronDown() {
		const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
		svg.setAttribute('class', 'baas-lease-accordion__chevron');
		svg.setAttribute('width', '16');
		svg.setAttribute('height', '16');
		svg.setAttribute('viewBox', '0 0 22 22');
		svg.setAttribute('fill', 'none');
		svg.setAttribute('aria-hidden', 'true');
		const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
		path.setAttribute('d', 'M4.583 8.25 11 14.667 17.417 8.25');
		path.setAttribute('stroke', 'currentColor');
		path.setAttribute('stroke-width', '1.8');
		path.setAttribute('stroke-linecap', 'round');
		path.setAttribute('stroke-linejoin', 'round');
		svg.appendChild(path);
		return svg;
	}

	function bindLeaseLayout(host) {
		const summaryCol = host.closest('.col');
		const row = summaryCol && summaryCol.parentElement;
		const overview = host.closest('.checkout-overview');
		if (row) row.classList.add('baas-lease-row');
		if (summaryCol) summaryCol.classList.add('baas-lease-summary-col');
		if (overview) overview.classList.add('baas-lease-overview');
	}

	function selectionFromParams(params) {
		const selection = {};
		params.forEach((value, key) => {
			if (key === 'i' || key === 'f' || key === 'qty' || key === 'q' || key === 'quantity') return;
			if (key === 'add-ons') {
				if (!selection[key]) selection[key] = [];
				selection[key].push(value);
				return;
			}
			selection[key] = value;
		});
		return selection;
	}

	function bindForm(form, result) {
		if (!form || !result.ok) return;
		form.addEventListener('submit', (event) => {
			event.preventDefault();
			const fd = new FormData(form);
			const body = {
				selection: selectionFromParams(parseSearch(window.location.search)),
				looptijd: fd.get('Huurtermijn'),
				displayedTotal: (Number(result.total) || 0) * (result.qty || 1),
				qty: result.qty || 1,
				referentie: referentie(),
				Voorletters: fd.get('Voorletters'),
				Voornaam: fd.get('Voornaam'),
				Achternaam: fd.get('Achternaam'),
				'E-mailadres': fd.get('E-mailadres'),
				Geboortedatum: fd.get('Geboortedatum'),
				Telefoonnummer: fd.get('Telefoonnummer'),
				Street: fd.get('Street'),
				Huisnummer: fd.get('Huisnummer'),
				Aanvulling: fd.get('Aanvulling'),
				Postcode: fd.get('Postcode'),
				Plaats: fd.get('Plaats'),
			};
			const submit = form.querySelector('[type="submit"]');
			if (submit) submit.disabled = true;
			fetch(APPLICATION_URL, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(body),
			})
				.then((r) =>
					r
						.json()
						.then((data) => ({ r, data }))
						.catch(() => ({ r, data: null })),
				)
				.then(({ r, data }) => {
					if (r.status === 409) {
						alert('De prijs is gewijzigd. Stel de fiets opnieuw samen in de configurator.');
						return;
					}
					if (r.status === 404 || r.status === 503 || (data && data.error === 'partner_not_configured')) {
						alert('De koppeling met de leasemaatschappij is nog niet actief. De Worker moet nog gedeployed worden.');
						return;
					}
					if (!r.ok) {
						alert('De aanvraag is onvolledig of kon niet worden gecontroleerd. Controleer het formulier.');
						return;
					}
					form.style.display = 'none';
					const done = document.createElement('p');
					done.className = 'baas-lease-msg';
					done.textContent =
						data && (data.status === 'received' || data.status === 'validated') ? 'Je lease-aanvraag is verzonden.' : 'Aanvraag ontvangen.';
					form.parentNode.insertBefore(done, form.nextSibling);
				})
				.catch(() => {
					alert('Er ging iets mis. Probeer het later opnieuw.');
				})
				.finally(() => {
					if (submit) submit.disabled = false;
				});
		});
	}

	function ensureSummaryStyles() {
		let css = document.getElementById('baas-lease-summary-css');
		if (!css) {
			css = document.createElement('style');
			css.id = 'baas-lease-summary-css';
			document.head.appendChild(css);
		}
		css.textContent =
			'#summary .cfg-root{--cfg-c-ink:#14181a;--cfg-c-ink-cell:#09090b;--cfg-c-grey-100:#f8f8f8;--cfg-c-grey-200:#efefef;--cfg-c-grey-600:#8a8a8a;--cfg-c-grey-800:#595959;--cfg-text:var(--cfg-c-ink);--cfg-muted:var(--cfg-c-grey-600);--cfg-cell-text:var(--cfg-c-ink-cell);--cfg-row-hover:var(--cfg-c-grey-100);--cfg-font:inherit;--cfg-text-sm:14px;--cfg-text-base:16px;--cfg-weight-medium:500;--cfg-weight-bold:700;--cfg-space-3:12px;--cfg-space-4:16px;--cfg-space-5:20px;--cfg-summary-min-w:356px;--cfg-summary-label-w-sm:96px;font-family:var(--cfg-font);color:var(--cfg-text)}' +
			'#summary .cfg-preview{position:relative;display:flex;align-items:center;justify-content:center;width:120px;height:120px;margin:0 0 0.75rem;overflow:unset;border:0;border-radius:8px;background-color: var(--base--bg-primary)}' +
			'#summary .cfg-preview__image{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;object-position:center;margin:0;pointer-events:none}' +
			'#summary .cfg-qty{position:absolute;z-index:99;top:-8px;right:-8px;margin:0;display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:999px;background:#14181a;color:#fff;font-size:13px;font-weight:700;line-height:1}' +
			'#summary .cfg-summary__table{overflow:hidden}' +
			'#summary .cfg-summary__table .cfg-table--summary{min-width:0}' +
			'#summary .cfg-table{--cfg-cell-pad-end:var(--cfg-space-4);display:flex;flex-direction:column;width:100%;font-family:var(--cfg-font)}' +
			'#summary .cfg-table--summary{min-width:var(--cfg-summary-min-w)}' +
			'#summary .cfg-row{display:flex;align-items:stretch;width:100%;border-bottom:1px solid var(--cfg-c-grey-200)}' +
			'#summary .cfg-table--summary .cfg-row:last-child{border-bottom:none}' +
			'#summary .cfg-row>.cfg-cell{flex:1 0 0;min-width:0}' +
			'#summary .cfg-cell{--cfg-cell-pad-y:var(--cfg-space-4);display:flex;align-items:center;min-width:0;padding: 8px 0px;color:var(--cfg-cell-text);font-size:var(--cfg-text-sm);font-weight:var(--cfg-weight-medium);line-height:var(--cfg-space-5);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
			'#summary .cfg-cell__content{display:block;min-width:0;max-width:100%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}' +
			'#summary .cfg-cell--secondary{color:var(--cfg-c-grey-800)}' +
			'#summary .cfg-cell--small{--cfg-cell-pad-y:var(--cfg-space-3)}' +
			'#summary .cfg-cell--large{font-size:var(--cfg-text-base);font-weight:var(--cfg-weight-bold)}' +
			'#summary .cfg-cell--medium{font-size:1rem;margin-top:0.25rem;margin-bottom:0.25rem}' +
			'#summary .cfg-cell--right{justify-content:flex-end;text-align:right}' +
			'#summary .cfg-table--summary .cfg-row>.cfg-cell:nth-child(1){max-width:30%;flex:stretch;padding-left:.5rem}' +
			'#summary .cfg-table--summary .cfg-row>.cfg-cell:nth-child(2){flex:stretch}' +
			'#summary .cfg-table--summary .cfg-row>.cfg-cell:nth-child(3){min-width:56px;padding-right:.5rem}' +
			'#summary .cfg-table--summary .cfg-row:nth-last-child(-n+2)>.cfg-cell:last-child{min-width:8rem}' +
			'@media (max-width:480px){#summary .cfg-table--summary{min-width:0}#summary .cfg-table--summary .cfg-row>.cfg-cell:nth-child(1){flex-basis:var(--cfg-summary-label-w-sm)}}' +
			'#summary .baas-lease-msg{padding:1rem 0}' +
			'#summary .baas-lease-accordion__toggle{display:none;align-items:center;justify-content:space-between;gap:12px;width:100%;padding:16px 0;border:0;border-bottom:1px solid var(--cfg-c-grey-200,#efefef);background:transparent;color:inherit;font:inherit;cursor:pointer;text-align:left}' +
			'#summary .baas-lease-accordion__label{display:inline-flex;align-items:center;gap:8px;font-size:16px;font-weight:500}' +
			'#summary .baas-lease-accordion__price{flex-shrink:0;font-size:16px;font-weight:700;white-space:nowrap}' +
			'#summary .baas-lease-accordion__chevron{flex-shrink:0;display:block;transition:transform .2s ease}' +
			'#summary .baas-lease-accordion.is-open .baas-lease-accordion__chevron{transform:rotate(180deg)}' +
			'@media (max-width:991px){' +
			'.baas-lease-row{display:flex!important;flex-direction:column}' +
			'.baas-lease-summary-col{order:-1;width:100%;max-width:100%}' +
			'.baas-lease-overview>.component-wrapper:first-child{display:none}' +
			'#summary .baas-lease-accordion__toggle{display:flex}' +
			'#summary .baas-lease-accordion__panel{display:none;padding:16px 0 8px}' +
			'#summary .baas-lease-accordion.is-open .baas-lease-accordion__panel{display:block}' +
			'}';
	}

	function mount() {
		const host = document.getElementById('summary');
		if (!host) return;
		const form = document.getElementById('wf-form-Contact-form-2') || document.querySelector('form[data-name="Contact form"]');
		ensureSummaryStyles();

		fetch(CONFIG_URL)
			.then((r) => {
				if (!r.ok) throw new Error('config');
				return r.json();
			})
			.then((config) => {
				const result = resolveBuild(config, parseSearch(window.location.search));
				render(host, result);
				bindLeaseLayout(host);
				bindForm(form, result);
			})
			.catch(() => {
				host.innerHTML = '<div class="baas-lease-msg"><p>De configuratie kon niet worden geladen. Probeer het later opnieuw.</p></div>';
			});
	}

	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
	else mount();
})();
