/** Shared selection resolution for /lease and POST /lease-application.
 *  Keep in sync with baas-configurator-component/core/data/useSelection.ts
 *  and snippets/lease.js.
 */

export const PARENT_OF = {
	tubes: 'tyres',
	'logo-color': 'frame',
	'hub-selection': 'wheels',
	'decal-color': 'wheels',
	finish: 'wheels',
};

export const PARENT_OPTION_FILTER = ['logo-color', 'hub-selection', 'decal-color', 'finish'];

const SKIP_GROUPS = new Set(['families', 'buildTypes', 'build-types', 'essentials']);
const SKU_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export class LeaseError extends Error {
	constructor(status, code, message) {
		super(message || code);
		this.name = 'LeaseError';
		this.status = status;
		this.code = code;
	}
}

export function parseConfiguratorSearch(search) {
	const q = String(search || '').split('#')[0];
	const raw = q.startsWith('?') ? q.slice(1) : q;
	return new URLSearchParams(raw.replace(/\?/g, '&'));
}

export function idsFromParams(params, groupId, multi) {
	const repeated = params.getAll(groupId).flatMap((v) => String(v).split(',').map((s) => s.trim()).filter(Boolean));
	if (multi || groupId === 'add-ons') return repeated;
	if (repeated.length) return [repeated[0]];
	return [];
}

export function optionsForModel(group, modelId) {
	if (!group?.options) return [];
	const pick = (id) => {
		if (!id) return [];
		return group.options[id] ?? group.options[String(id).toLowerCase()] ?? [];
	};
	const opts = pick(modelId);
	if (opts.length > 0) return opts;
	const picker = group.id === 'families' || group.id === 'essentials' || group.id === 'buildTypes' || group.id === 'build-types';
	if (!picker) return [];
	const any = Object.values(group.options).find((arr) => Array.isArray(arr) && arr.length > 0) || [];
	return any;
}

export function findOption(opts, key) {
	const k = String(key);
	return opts.find((o) => o.id === k || o.slug === k || String(o.cmsId || '') === k);
}

function variantLookup(config) {
	const map = {};
	const register = (key, canonical) => {
		if (key == null || key === '') return;
		map[String(key)] = canonical;
		map[String(key).toLowerCase()] = canonical;
	};
	for (const v of config?.variants || []) {
		const slug = String(v.slug || v.id);
		register(v.id, slug);
		register(v.slug, slug);
		register(v.cmsId, slug);
	}
	const buildGroup = config?.groups?.find((g) => g.id === 'buildTypes' || g.id === 'build-types');
	if (buildGroup) {
		for (const o of optionsForModel(buildGroup, Object.keys(buildGroup.options || {})[0] || '')) {
			register(o.id, String(o.slug || o.id));
			register(o.slug, String(o.slug || o.id));
			register(o.cmsId, String(o.slug || o.id));
		}
	}
	return map;
}

export function canonicalModelId(config, raw, fallback = 'novel-aero') {
	const lookup = variantLookup(config);
	if (raw && lookup[raw]) return lookup[raw];
	if (raw && lookup[String(raw).toLowerCase()]) return lookup[String(raw).toLowerCase()];
	if (raw) return String(raw);
	return String(config?.variants?.[0]?.slug || config?.variants?.[0]?.id || fallback);
}

function optionImage(o, field = 'image') {
	if (!o) return '';
	const raw = field === 'image2' ? o.image2 : o.image;
	if (!raw) return '';
	if (typeof raw === 'string') return raw;
	if (typeof raw === 'object' && raw.url) return String(raw.url);
	return '';
}

function parsePreviewLayer(layer) {
	if (String(layer).endsWith(':image2')) return { groupId: String(layer).slice(0, -':image2'.length), imageField: 'image2' };
	return { groupId: String(layer), imageField: 'image' };
}

function hasConfigParams(params) {
	if (params.get('m') || params.get('model') || params.get('buildTypes') || params.get('build-types') || params.get('essentials')) return true;
	for (const [k, v] of params.entries()) {
		if (k === 'i' || k === 'f' || k === 'code' || k === 'omschrijving' || k === 'inkoopprijs' || k === 'qty' || k === 'q' || k === 'quantity') continue;
		if (v) return true;
	}
	return false;
}

/** Resolve option IDs against a /config payload. Does not auto-fill defaults. */
export function resolveBuild(config, input) {
	const params = input instanceof URLSearchParams ? input : selectionToParams(input);
	if (!config?.groups) {
		return { ok: false, empty: true, error: 'no_config', lines: [], total: 0, images: [], unresolved: [], missingRequired: [] };
	}
	if (!hasConfigParams(params)) {
		return { ok: false, empty: true, error: 'empty', lines: [], total: 0, images: [], unresolved: [], missingRequired: [] };
	}

	const buildKey = params.get('buildTypes') || params.get('build-types') || params.get('essentials') || params.get('m') || params.get('model') || '';
	const variantId = canonicalModelId(config, buildKey);
	const variant = (config.variants || []).find((v) => v.id === variantId || v.slug === variantId);
	if (!variant) {
		return { ok: false, empty: false, error: 'unknown_variant', variantId, lines: [], total: 0, images: [], unresolved: [{ groupId: 'buildTypes', id: buildKey }], missingRequired: ['buildTypes'] };
	}

	const selection = { buildTypes: variantId };
	const unresolved = [];
	const lines = [];
	const basePrice = Number(variant.basePrice || variant.price || 0);
	lines.push({
		groupId: 'buildTypes',
		groupLabel: 'Foundation',
		optionId: String(variant.cmsId || variant.id),
		label: String(variant.label || variant.name || variantId),
		price: basePrice,
		image: optionImage(variant),
	});

	const groups = [...config.groups].sort((a, b) => {
		const ac = !!PARENT_OF[a.id];
		const bc = !!PARENT_OF[b.id];
		if (ac === bc) return 0;
		return ac ? 1 : -1;
	});

	for (const g of groups) {
		if (SKIP_GROUPS.has(g.id)) continue;
		const rawIds = idsFromParams(params, g.id, !!g.multi);
		if (rawIds.length === 0) continue;

		let selectable = optionsForModel(g, variantId).filter((o) => !o.outOfStock);
		if (PARENT_OPTION_FILTER.includes(g.id)) {
			const parentId = PARENT_OF[g.id];
			const parentSel = selection[parentId];
			const parentOptionId = String(Array.isArray(parentSel) ? parentSel[0] : parentSel || '');
			selectable = selectable.filter(
				(o) => Array.isArray(o.availableOnRefs) && o.availableOnRefs.some((ref) => String(ref) === parentOptionId),
			);
		}

		const found = [];
		for (const id of rawIds) {
			const opt = findOption(selectable, id) || findOption(optionsForModel(g, variantId), id);
			if (!opt || !findOption(selectable, opt.id)) {
				unresolved.push({ groupId: g.id, id });
				continue;
			}
			found.push(opt);
			lines.push({
				groupId: g.id,
				groupLabel: String(g.label || g.id),
				optionId: String(opt.id),
				label: String(opt.label || ''),
				price: Number(opt.price || 0),
				image: optionImage(opt, 'image'),
				image2: optionImage(opt, 'image2'),
			});
		}
		if (found.length === 0) continue;
		selection[g.id] = g.multi || g.id === 'add-ons' ? found.map((o) => o.id) : found[0].id;
	}

	const missingRequired = [];
	for (const g of config.groups) {
		if (SKIP_GROUPS.has(g.id) || !g.required) continue;
		const selectable = optionsForModel(g, variantId).filter((o) => !o.outOfStock);
		if (PARENT_OPTION_FILTER.includes(g.id)) {
			const parentId = PARENT_OF[g.id];
			const parentSel = selection[parentId];
			const parentOptionId = String(Array.isArray(parentSel) ? parentSel[0] : parentSel || '');
			const filtered = selectable.filter(
				(o) => Array.isArray(o.availableOnRefs) && o.availableOnRefs.some((ref) => String(ref) === parentOptionId),
			);
			if (filtered.length === 0) continue;
		} else if (selectable.length === 0) {
			continue;
		}
		if (selection[g.id] == null || (Array.isArray(selection[g.id]) && selection[g.id].length === 0)) {
			missingRequired.push(g.id);
		}
	}

	const layers = config.preview?.layers || [];
	const images = layers.flatMap((layer) => {
		const { groupId, imageField } = parsePreviewLayer(layer);
		const selected = selection[groupId];
		const ids = Array.isArray(selected) ? selected : selected ? [String(selected)] : [];
		const g = config.groups.find((x) => x.id === groupId);
		if (!g) return [];
		const opts = optionsForModel(g, variantId);
		return ids
			.map((id) => optionImage(findOption(opts, id), imageField))
			.filter(Boolean);
	});

	const total = lines.reduce((sum, line) => sum + (Number(line.price) || 0), 0);
	const ok = unresolved.length === 0 && missingRequired.length === 0;
	return {
		ok,
		empty: false,
		error: ok ? null : unresolved.length ? 'unresolved' : 'incomplete',
		variantId,
		variant,
		selection,
		lines,
		total,
		images,
		unresolved,
		missingRequired,
	};
}

export function selectionToParams(selection) {
	if (typeof selection === 'string') return parseConfiguratorSearch(selection);
	const params = new URLSearchParams();
	if (!selection || typeof selection !== 'object') return params;
	for (const [key, value] of Object.entries(selection)) {
		if (value == null || value === '') continue;
		if (Array.isArray(value)) {
			for (const id of value) params.append(key, String(id));
		} else {
			params.set(key, String(value));
		}
	}
	return params;
}

export function randomSkuSuffix(length = 6) {
	const bytes = new Uint8Array(length);
	crypto.getRandomValues(bytes);
	let out = '';
	for (let i = 0; i < length; i++) out += SKU_ALPHABET[bytes[i] % SKU_ALPHABET.length];
	return out;
}

export function productCode(variantId) {
	const model = String(variantId || 'bike')
		.toUpperCase()
		.replace(/[^A-Z0-9]+/g, '-')
		.replace(/^-|-$/g, '');
	return `BAAS-${model}-${randomSkuSuffix()}`;
}

export function productOmschrijving(resolved) {
	const model = resolved.variant?.label || resolved.variantId || 'BAAS';
	const groupset = resolved.lines.find((l) => l.groupId === 'groupsets')?.label;
	return ['BAAS', model, groupset].filter(Boolean).map((s) => String(s).trim()).join(', ');
}

export function addonLabels(resolved) {
	return resolved.lines.filter((l) => l.groupId === 'add-ons').map((l) => l.label).filter(Boolean);
}

/** Besteloverzicht as plain text for FLH `opmerking` and the BAAS owner notice. */
export function specSheet(resolved) {
	return (resolved.lines || [])
		.map((line) => `${String(line.groupLabel || '').trim()}\n${String(line.label || '').trim()}`)
		.filter((block) => block.trim())
		.join('\n\n');
}
