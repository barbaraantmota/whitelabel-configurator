const WF_API = 'https://api.webflow.com/v2';
const KV_KEY = 'config:v1';

export function createConfigurator(PROJECT) {
	const corsHeaders = (request) => {
		const origin = request.headers.get('Origin');
		const allow = PROJECT.allowOrigins.includes(origin) ? origin : PROJECT.allowOrigins[0];
		return {
			'Access-Control-Allow-Origin': allow,
			'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
			'Access-Control-Allow-Headers': 'Content-Type',
			Vary: 'Origin',
		};
	};

	return {
		async fetch(request, env, ctx) {
			const url = new URL(request.url);
			const cors = corsHeaders(request);
			if (request.method === 'OPTIONS') return new Response(null, { headers: cors });

			if (url.pathname === '/config' && request.method === 'GET') {
				let json = await env.CONFIG_KV.get(KV_KEY);
				if (!json) {
					json = JSON.stringify(await buildConfig(PROJECT, env));
					await env.CONFIG_KV.put(KV_KEY, json);
				}
				return new Response(json, {
					headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=30, s-maxage=30' },
				});
			}
			if (url.pathname === '/rebuild' && request.method === 'POST') {
				if (url.searchParams.get('key') !== env.WEBHOOK_KEY) return new Response('Forbidden', { status: 403, headers: cors });
				ctx.waitUntil(rebuild(PROJECT, env));
				return new Response('ok', { headers: cors });
			}
			return new Response('Not found', { status: 404, headers: cors });
		},
		async scheduled(event, env, ctx) {
			ctx.waitUntil(rebuild(PROJECT, env));
		},
	};
}

async function rebuild(PROJECT, env) {
	await env.CONFIG_KV.put(KV_KEY, JSON.stringify(await buildConfig(PROJECT, env)));
}

async function buildConfig(PROJECT, env) {
	const token = env.WEBFLOW_TOKEN;
	const schemaCache = new Map();

	async function optionIdToName(collectionId, slug) {
		const key = `${collectionId}:${slug}`;
		if (schemaCache.has(key)) return schemaCache.get(key);
		const schema = await api(`/collections/${collectionId}`, token);
		const field = (schema.fields || []).find((f) => f.slug === slug);
		const map = {};
		(field?.validations?.options || []).forEach((o) => {
			map[o.id] = String(o.name).toLowerCase();
		});
		schemaCache.set(key, map);
		return map;
	}
	async function optionName(collectionId, slug, raw) {
		if (raw == null || raw === '') return '';
		const m = await optionIdToName(collectionId, slug);
		return (m[raw] || String(raw)).toLowerCase();
	}

	let tagNames = {};
	if (PROJECT.tags) {
		const tagItems = await listAll(PROJECT.tags.collectionId, token);
		for (const t of tagItems) {
			tagNames[t.id] = t.fieldData?.[PROJECT.tags.labelField || 'name'] ?? '';
		}
	}

	const LAYOUT_MAP = {
		'1 per row': 'rows',
		'2 per row': 'grid-2',
		'3 per row': 'grid-3',
		'max per row': 'max',
	};
	let layoutOverrides = {};
	if (PROJECT.layouts) {
		const L = PROJECT.layouts;
		const items = await listAll(L.collectionId, token);
		for (const it of items) {
			const f = it.fieldData || {};
			const target = String(f[L.idField || 'id'] ?? '').trim();
			const raw = await optionName(L.collectionId, L.layoutField || 'layout', f[L.layoutField || 'layout']);
			const norm = LAYOUT_MAP[raw];
			if (target && norm) layoutOverrides[target] = norm;
		}
	}

	// 1) Variants (e.g. Models). Also build model-item-id -> variant id, used to
	//    resolve each option's Multi-reference availability.
	const V = PROJECT.variants;
	const vItems = await listAll(V.collectionId, token);
	const itemToVariant = {};
	const variants = [];
	for (const it of vItems) {
		const f = it.fieldData || {};
		const name = await optionName(V.collectionId, V.field, f[V.field]);
		const vid = V.map[name];
		if (!vid) continue;
		itemToVariant[it.id] = vid;
		const variant = { id: vid, label: V.labels?.[vid] ?? f[V.labelField] ?? vid, basePrice: Number(f[V.basePriceField]) || 0 };
		for (const [outKey, slug] of Object.entries(V.extraFields || {})) variant[outKey] = payloadValue(f[slug]);
		if (V.fields?.tags) variant.tags = resolveTags(f[V.fields.tags], tagNames);
		if (V.fields?.sublabel) variant.sublabel = f[V.fields.sublabel] ?? '';
		variants.push(variant);
	}
	if (V.order) variants.sort((a, b) => V.order.indexOf(a.id) - V.order.indexOf(b.id));
	const variantIds = variants.map((v) => v.id);

	// 2) Option groups.
	const groups = [];
	for (const g of PROJECT.groups) {
		const items = await listAll(g.collectionId, token);
		const orderSlug = g.fields.order ?? 'order';
		const orderOf = (it) => {
			const v = it.fieldData?.[orderSlug];
			return v === null || v === undefined || v === '' ? NaN : Number(v);
		};
		items.sort((a, b) => {
			const ao = orderOf(a);
			const bo = orderOf(b);
			const aHas = Number.isFinite(ao);
			const bHas = Number.isFinite(bo);
			if (aHas && bHas && ao !== bo) return ao - bo; // lowest Order first
			if (aHas !== bHas) return aHas ? -1 : 1; // numbered items before unnumbered
			// fallback (both unnumbered): previous behavior — newest published first
			return new Date(b.lastPublished || b.createdOn || 0).getTime() - new Date(a.lastPublished || a.createdOn || 0).getTime();
		});
		const options = Object.fromEntries(variantIds.map((id) => [id, []]));
		for (const it of items) {
			const f = it.fieldData || {};
			const forVariants = g.fields.availableOn ? resolveVariantsFromRefs(f[g.fields.availableOn], itemToVariant, variantIds) : variantIds;
			const baseOpt = {
				id: it.id,
				label: f[g.fields.label] ?? '',
				...(g.fields.price ? { price: Number(f[g.fields.price]) || 0 } : {}),
				...(g.fields.swatch && f[g.fields.swatch] ? { swatch: colorHex(f[g.fields.swatch]) } : {}),
				...(g.fields.default && f[g.fields.default] ? { default: true } : {}),
				...(g.fields.tags ? { tags: resolveTags(f[g.fields.tags], tagNames) } : {}),
				...(g.fields.sublabel && f[g.fields.sublabel] ? { sublabel: f[g.fields.sublabel] } : {}),
				...(f.slug ? { slug: f.slug } : {}),
				...(g.fields.value1 && f[g.fields.value1] != null ? { value1: f[g.fields.value1] } : {}),
				...(g.fields.value2 && f[g.fields.value2] != null ? { value2: f[g.fields.value2] } : {}),
				...((f[g.fields.helpText ?? 'help-text'] ?? '') !== '' ? { helpText: f[g.fields.helpText ?? 'help-text'] } : {}),
				...(g.fields.radio && f[g.fields.radio] ? { radio: true } : {}),
			};
			for (const vid of forVariants) {
				const render = renderPayload(g, f, vid);
				if (g.requireRender && !hasRender(g.render, render)) continue;
				options[vid].push({ ...baseOpt, ...render });
			}
		}
		groups.push({
			id: g.id,
			label: g.label,
			render: g.render,
			showName: !!g.showName,
			layout: layoutOverrides[g.collectionId] ?? g.layout ?? 'rows',
			description: g.description || '',
			options,
		});
	}

	const out = { variants, groups, preview: PROJECT.preview };
	// Backward-compat aliases so the existing BAAS component keeps working unchanged.
	if (PROJECT.preview?.type === 'imageStack') {
		out.models = variants;
		out.layers = PROJECT.preview.layers;
	}
	return out;
}

// availableOn is a Multi-reference (array of variant item ids) or single ref (string).
// Empty -> shown nowhere. Unknown ids are ignored.
function resolveVariantsFromRefs(value, itemToVariant, variantIds) {
	if (value == null || value === '') return [];
	const ids = Array.isArray(value) ? value : [value];
	const out = new Set();
	for (const raw of ids) {
		const id = typeof raw === 'string' ? raw : raw?.id || raw?._id; // tolerate {id} objects
		const v = itemToVariant[id];
		if (v && variantIds.includes(v)) out.add(v);
	}
	return [...out];
}

function resolveTags(value, tagNames) {
	if (value == null || value === '') return [];
	const ids = Array.isArray(value) ? value : [value];
	return ids
		.map((raw) => (typeof raw === 'string' ? raw : raw?.id || raw?._id))
		.map((id) => tagNames[id])
		.filter(Boolean);
}

function renderPayload(g, f, vid) {
	switch (g.render) {
		case 'layer':
			return {
				image: imgUrl(g.fields.imageByVariant?.[vid] ? f[g.fields.imageByVariant[vid]] : f[g.fields.image]),
			};
		case 'part':
			return { glbUrl: linkOrImg(f[g.fields.glbByVariant?.[vid] ?? g.fields.glb]), node: g.node };
		case 'material':
			return {
				target: g.target,
				hex: g.fields.hex ? colorHex(f[g.fields.hex]) : undefined,
				variant: g.fields.materialVariant ? f[g.fields.materialVariant] : undefined,
			};
		case 'toggle':
			return { node: g.node };
		default:
			return {};
	}
}

function hasRender(type, payload) {
	if (type === 'layer') return !!payload.image;
	if (type === 'part') return !!payload.glbUrl;
	return true;
}

function payloadValue(v) {
	if (!v) return '';
	if (typeof v === 'string') return v;
	return v.url || v.hex || v;
}
function imgUrl(v) {
	if (!v) return '';
	return typeof v === 'string' ? v : v.url || '';
}
function linkOrImg(v) {
	if (!v) return '';
	if (typeof v === 'string') return v;
	return v.url || v.href || '';
}
function colorHex(v) {
	return typeof v === 'string' ? v : v?.hex || '';
}

async function api(path, token) {
	const r = await fetch(`${WF_API}${path}`, { headers: { Authorization: `Bearer ${token}`, accept: 'application/json' } });
	if (!r.ok) throw new Error(`Webflow ${r.status}: ${await r.text()}`);
	return r.json();
}
async function listAll(collectionId, token) {
	const out = [];
	let offset = 0;
	const limit = 100;
	while (true) {
		const d = await api(`/collections/${collectionId}/items/live?limit=${limit}&offset=${offset}`, token);
		out.push(...(d.items || []));
		const total = d.pagination?.total ?? out.length;
		offset += limit;
		if (offset >= total || !d.items?.length) break;
	}
	return out;
}
