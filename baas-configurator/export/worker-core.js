const WF_API = 'https://api.webflow.com/v2';
const KV_KEY = 'config:v1';

async function postFietslease(env, payload) {
	const url = env.FLH_WEBHOOK_URL;
	const token = env.FLH_PARTNER_TOKEN;
	if (!url || !token || !env.FLH_PARTNER_CODE) {
		const err = new Error('partner_not_configured');
		err.status = 503;
		err.code = 'partner_not_configured';
		throw err;
	}
	let res;
	try {
		res = await fetch(url, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'X-Partner-Token': token,
			},
			body: JSON.stringify(payload),
		});
	} catch {
		const err = new Error('partner_unreachable');
		err.status = 502;
		err.code = 'partner_unreachable';
		throw err;
	}
	if (res.status === 200) return;
	if (res.status === 401) {
		const err = new Error('partner_auth');
		err.status = 502;
		err.code = 'partner_auth';
		throw err;
	}
	if (res.status === 400) {
		const err = new Error('incomplete');
		err.status = 400;
		err.code = 'incomplete';
		throw err;
	}
	const err = new Error('partner_error');
	err.status = 502;
	err.code = 'partner_error';
	throw err;
}

function escapeHtml(s) {
	return String(s || '')
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');
}

async function notifyBaasOwner(env, owner) {
	if (!owner || typeof env.EMAIL?.send !== 'function') return;
	const to = env.LEASE_OWNER_EMAIL;
	const from = env.LEASE_FROM_EMAIL;
	if (!to || !from) return;
	try {
		await env.EMAIL.send({
			to,
			from: { email: from, name: 'BAAS Cycling' },
			replyTo: owner.replyTo || from,
			subject: owner.subject,
			text: owner.text,
			html: `<pre style="font-family:ui-sans-serif,system-ui,sans-serif;white-space:pre-wrap;font-size:14px;line-height:1.45">${escapeHtml(owner.text)}</pre>`,
		});
	} catch {
		// Partner already accepted; owner mail is best-effort.
	}
}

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
			if (url.pathname === '/lease-application' && request.method === 'POST') {
				const origin = request.headers.get('Origin');
				if (origin && !PROJECT.allowOrigins.includes(origin)) {
					return new Response('Forbidden', { status: 403 });
				}
				if (typeof PROJECT.buildLeaseApplication !== 'function') {
					return new Response(JSON.stringify({ error: 'not_configured' }), {
						status: 500,
						headers: { ...cors, 'Content-Type': 'application/json' },
					});
				}
				const len = Number(request.headers.get('Content-Length') || 0);
				if (len > 32_000) return new Response('Payload too large', { status: 413, headers: cors });
				let body;
				try {
					body = await request.json();
				} catch {
					return new Response(JSON.stringify({ error: 'onvolledig' }), {
						status: 400,
						headers: { ...cors, 'Content-Type': 'application/json' },
					});
				}
				try {
					let json = await env.CONFIG_KV.get(KV_KEY);
					if (!json) {
						json = JSON.stringify(await buildConfig(PROJECT, env));
						await env.CONFIG_KV.put(KV_KEY, json);
					}
					const config = JSON.parse(json);
					const built = PROJECT.buildLeaseApplication(config, body, {
						partnerCode: env.FLH_PARTNER_CODE,
					});
					await postFietslease(env, built.payload);
					ctx.waitUntil(notifyBaasOwner(env, built.owner));
					return new Response(JSON.stringify({ status: 'received', referentie: built.referentie }), {
						headers: { ...cors, 'Content-Type': 'application/json' },
					});
				} catch (err) {
					const status = Number(err?.status) || 500;
					const code = err?.code || 'error';
					return new Response(JSON.stringify({ error: code }), {
						status: status === 409 ? 409 : status === 400 ? 400 : 500,
						headers: { ...cors, 'Content-Type': 'application/json' },
					});
				}
			}
			return new Response('Not found', { status: 404, headers: cors });
		},
		async scheduled(event, env, ctx) {
			ctx.waitUntil(rebuild(PROJECT, env));
		},
	};
}

export async function rebuild(PROJECT, env) {
	await env.CONFIG_KV.put(KV_KEY, JSON.stringify(await buildConfig(PROJECT, env)));
}

async function buildConfig(PROJECT, env) {
	const token = env.WEBFLOW_TOKEN;
	const collectionFieldsCache = new Map();

	// 1. Fetch Build Types (base models). available-on on every other collection
	//    is a reference/multi-reference into this collection.
	const buildTypeCollectionId =
		PROJECT.globals?.buildTypes?.collectionId || PROJECT.globals?.variants?.collectionId || '6a7c320c8f447ab89c9351a3';
	const buildTypeItems = await listAll(buildTypeCollectionId, token);

	const itemToVariant = {};
	const registerAlias = (from, to) => {
		if (from == null || from === '' || !to) return;
		const key = String(from);
		itemToVariant[key] = to;
		itemToVariant[key.toLowerCase()] = to;
	};

	for (const item of buildTypeItems) {
		const slug = item.fieldData?.slug || item.slug || item.id;
		registerAlias(item.id, slug);
		registerAlias(item._id, slug);
		registerAlias(slug, slug);
		registerAlias(item.fieldData?.slug, slug);
		registerAlias(item.fieldData?.name, slug);
		// "novel-aero" should also match a leftover "aero" id from older CMS data
		if (typeof slug === 'string' && slug.startsWith('novel-')) {
			registerAlias(slug.replace(/^novel-/, ''), slug);
		}
	}

	const modesCollectionId = PROJECT.globals?.modes?.collectionId || '6a7c313455e0c9aa2ef34e9c';
	const modeItems = await listAllSafe(modesCollectionId, token);
	const familySlugById = {};
	for (const it of modeItems) {
		const slug = it.fieldData?.slug || it.slug || '';
		if (it.id) familySlugById[it.id] = slug;
		if (it._id) familySlugById[it._id] = slug;
		if (slug) familySlugById[slug] = slug;
	}

	const tagsCollectionId = PROJECT.globals?.tags?.collectionId || '6a66fd40900b66cceecc0bba';
	const tagLabelField = PROJECT.globals?.tags?.fields?.label || 'name';
	const tagItems = await listAllSafe(tagsCollectionId, token);
	const tagById = {};
	for (const it of tagItems) {
		const fd = it.fieldData || {};
		const tag = {
			label: fd[tagLabelField] || fd.name || fd.label || it.name || '',
			icon: imgUrl(fd.icon || fd.image || fd['inner-image'] || fd['small-image']),
		};
		if (!tag.label) continue;
		if (!tag.icon) delete tag.icon;
		const keys = [it.id, it._id, fd.slug, it.slug, tag.label];
		for (const key of keys) {
			if (!key) continue;
			tagById[key] = tag;
			tagById[String(key).toLowerCase()] = tag;
		}
	}

	const colorCatCfg = PROJECT.globals?.colorCategories || {};
	const colorCatCollectionId = colorCatCfg.collectionId || '6a830f9819aba0dd3132b88c';
	const colorCatItems = await listAllSafe(colorCatCollectionId, token);
	const colorCategoryById = {};
	const colorCategories = [];
	for (const it of colorCatItems) {
		const fd = it.fieldData || {};
		const cat = {
			id: it.id || it._id,
			slug: fd.slug || it.slug || '',
			label: fd[colorCatCfg.fields?.label || 'name'] || fd.name || '',
			spec: firstText(fd, [colorCatCfg.fields?.spec, 'spec', 'spec-2', 'specs', 'description']) || '',
			order: Number(fd[colorCatCfg.fields?.order || 'order'] ?? fd.order) || 0,
		};
		if (!cat.id || !cat.label) continue;
		colorCategories.push(cat);
		const keys = [it.id, it._id, fd.slug, it.slug, cat.label];
		for (const key of keys) {
			if (!key) continue;
			colorCategoryById[key] = cat;
			colorCategoryById[String(key).toLowerCase()] = cat;
		}
	}
	colorCategories.sort(byOptionOrder);

	const preferredOrder = PROJECT.globals?.variants?.order ||
		PROJECT.variants?.order || ['novel-aero', 'novel-gravel', 'novel-aero-frameset', 'novel-gravel-frameset'];
	const allVariantKeys = Array.from(
		new Set([...preferredOrder, ...buildTypeItems.map((v) => v.fieldData?.slug || v.slug).filter(Boolean)]),
	);

	// 3. Fetch Layouts / Default Settings
	const layoutItems = await listAll(PROJECT.layouts.collectionId, token);
	const layoutFieldSlug = PROJECT.layouts.layoutField || 'layout';
	await resolveFieldSlug(PROJECT.layouts.collectionId, layoutFieldSlug, token, collectionFieldsCache);
	const layoutChoiceMap = optionChoiceMap(collectionFieldsCache.get(PROJECT.layouts.collectionId), layoutFieldSlug);
	const layoutOf = (fields) => normalizeLayout(fields[layoutFieldSlug] ?? fields.layout ?? fields.Layout, layoutChoiceMap);
	const sectionFieldSlug = PROJECT.layouts.sectionField || 'section';
	await resolveFieldSlug(PROJECT.layouts.collectionId, sectionFieldSlug, token, collectionFieldsCache);
	const sectionChoiceMap = optionChoiceMap(collectionFieldsCache.get(PROJECT.layouts.collectionId), sectionFieldSlug);
	const sectionOf = (fields) => normalizeSection(fields[sectionFieldSlug] ?? fields.section ?? fields.Section, sectionChoiceMap);

	const makeFamiliesGroup = (layoutFields = {}) => {
		const familyOptions = modeItems
			.map((it) => {
				const fd = it.fieldData || {};
				const innerImage = firstImage(fd, ['inner-image']);
				return {
					id: fd.slug || it.slug || it.id,
					cmsId: it.id || it._id,
					slug: fd.slug || it.slug,
					label: fd.name || it.name,
					fieldName: firstText(fd, ['field-name']),
					sublabel: firstText(fd, ['spec', 'specs', 'description']),
					innerImage,
					price: readPrice(fd, ['price-delta', 'price']),
					order: readOrder(fd, 'order'),
				};
			})
			.sort(byOptionOrder);
		modesData = {
			id: 'families',
			label: layoutFields['label'] || 'Kies uw model',
			order: Number(layoutFields['order']) || 10,
			options: familyOptions,
		};
		const familyOptionsByVariant = Object.fromEntries(allVariantKeys.map((key) => [key, familyOptions]));
		return {
			id: 'families',
			collectionId: modesCollectionId,
			label: layoutFields['label'] || 'Kies uw model',
			layout: layoutFields.layoutResolved || 'grid-2',
			section: 'step-1',
			required: true,
			multi: false,
			order: Number(layoutFields['order']) || 10,
			render: 'layer',
			showName: false,
			...layoutGuide(layoutFields, PROJECT),
			options: familyOptionsByVariant,
		};
	};

	let modesData = null;
	let buildTypesData = null;
	const groups = [];

	for (const layoutItem of layoutItems) {
		const f = layoutItem.fieldData || {};
		const rawCollectionId = f['collection-id'] || f['collectionId'] || f[PROJECT.layouts.idField];
		const targetCollectionId = asRefIds(rawCollectionId)[0] || (typeof rawCollectionId === 'string' ? rawCollectionId : '');
		if (!targetCollectionId) continue;

		// A) SPECIAL CASE 1: Families / Modes Collection (6a7c313455e0c9aa2ef34e9c)
		if (targetCollectionId === PROJECT.globals?.modes?.collectionId || targetCollectionId === '6a7c313455e0c9aa2ef34e9c') {
			groups.push(makeFamiliesGroup({ ...f, layoutResolved: layoutOf(f) }));
			continue;
		}

		// Color categories group frames in the UI; they are not a selectable group.
		if (targetCollectionId === colorCatCollectionId) continue;

		// B) SPECIAL CASE 2: Build Types Collection (6a7c320c8f447ab89c9351a3)
		if (targetCollectionId === buildTypeCollectionId) {
			const buildOptions = buildTypeItems
				.map((it) => {
					const fd = it.fieldData || {};
					const familyId = asRefIds(fd.family)[0] || '';
					const familySlug = familySlugById[familyId] || familySlugById[String(familyId).toLowerCase()] || '';
					return {
						id: fd.slug || it.slug || it.id,
						slug: fd.slug || it.slug,
						cmsId: it.id || it._id,
						label: fd.name || it.name,
						fieldName: firstText(fd, ['field-name']),
						sublabel: firstText(fd, ['spec', 'description']),
						innerImage: firstImage(fd, ['inner-image', 'small-image']),
						image: imgUrl(fd.image),
						price: readPrice(fd, ['price-delta', 'price']),
						essential: isSwitchOn(fd.essential),
						family: familyId,
						familySlug,
						tags: resolveTags(fd, tagById, 'tags'),
						order: readOrder(fd, 'order-2'),
					};
				})
				.sort(byOptionOrder);

			buildTypesData = {
				id: 'buildTypes',
				label: f['label'] || 'Wat wilt u configureren?',
				order: Number(f['order']) || 20,
				options: buildOptions,
			};

			const buildOptionsByVariant = Object.fromEntries(allVariantKeys.map((key) => [key, buildOptions]));
			groups.push({
				id: 'buildTypes',
				collectionId: targetCollectionId,
				label: f['label'] || 'Wat wilt u configureren?',
				layout: layoutOf(f),
				section: 'step-1',
				required: true,
				multi: false,
				order: Number(f['order']) || 20,
				render: 'layer',
				showName: false,
				...layoutGuide(f, PROJECT),
				options: buildOptionsByVariant,
			});
			continue;
		}

		// C) STANDARD COMPONENT GROUPS (Frame, Wheels, Saddles, etc.)
		const schema = PROJECT.groups[targetCollectionId];
		if (!schema) continue;

		const items = await listAll(targetCollectionId, token);
		const options = Object.fromEntries(allVariantKeys.map((id) => [id, []]));
		const alwaysAvailable = !schema.fields.availableOn;
		const availableOnSlug = alwaysAvailable
			? ''
			: await resolveFieldSlug(targetCollectionId, schema.fields.availableOn || 'available-on', token, collectionFieldsCache);
		const outOfStockSlug = await resolveFieldSlug(
			targetCollectionId,
			schema.fields.outOfStockOn || 'out-of-stock-on',
			token,
			collectionFieldsCache,
		);
		const overlayImageSlug = await resolveFieldSlug(targetCollectionId, schema.fields.image || 'image', token, collectionFieldsCache);
		const overlayImage2Slug = schema.fields.image2
			? await resolveFieldSlug(targetCollectionId, schema.fields.image2, token, collectionFieldsCache)
			: '';
		const mandatorySlug = await resolveFieldSlug(targetCollectionId, schema.fields.mandatory || 'mandatory', token, collectionFieldsCache);
		const categorySlug = schema.fields.category
			? await resolveFieldSlug(targetCollectionId, schema.fields.category, token, collectionFieldsCache)
			: '';
		const schemaForRender = {
			...schema,
			fields: { ...schema.fields, image: overlayImageSlug, ...(overlayImage2Slug ? { image2: overlayImage2Slug } : {}) },
		};

		for (const item of items) {
			const itemFields = item.fieldData || {};
			const rawAvailableOn = readRefField(itemFields, availableOnSlug);
			const availableOnBuildTypes = resolveVariantsFromRefs(rawAvailableOn, itemToVariant, allVariantKeys);
			const rawAvailableOnIds = asRefIds(rawAvailableOn);
			const outOfStockOnRefs = resolveOutOfStockVariants(readRefField(itemFields, outOfStockSlug), itemToVariant, allVariantKeys);

			// No available-on field on the collection (e.g. Tubes) → every bike.
			// Empty available-on = shown nowhere.
			// Refs that map to Build Types / essential SKUs → bucket by those bikes.
			// Refs that don't (e.g. Logo Colours → frame colour items) stay on
			// foundation keys only; the UI unions them for parent filters.
			let bucketKeys = availableOnBuildTypes;
			let availableOnRefs = availableOnBuildTypes;
			if (alwaysAvailable) {
				bucketKeys = allVariantKeys;
				availableOnRefs = [];
			} else if (availableOnBuildTypes.length === 0 && rawAvailableOnIds.length > 0) {
				bucketKeys = preferredOrder.filter((k) => allVariantKeys.includes(k));
				if (bucketKeys.length === 0) bucketKeys = allVariantKeys.slice(0, 1);
				availableOnRefs = rawAvailableOnIds;
			}

			const categoryRef = asRefIds(
				readRefField(itemFields, categorySlug) ?? readRefField(itemFields, 'category') ?? readRefField(itemFields, 'color-category'),
			)[0];
			const colorCat =
				(categoryRef && (colorCategoryById[categoryRef] || colorCategoryById[String(categoryRef).toLowerCase()])) || undefined;

			for (const key of bucketKeys) {
				if (!options[key]) options[key] = [];
				options[key].push({
					id: item.id || item._id,
					slug: itemFields.slug,
					label: itemFields[schema.fields.label || 'name'] || '',
					fieldName: firstText(itemFields, [schema.fields.fieldName, 'field-name']),
					price: readPrice(itemFields, [schema.fields.price, 'price-delta', 'price']),
					sublabel: firstText(itemFields, ['spec', schema.fields.sublabel, 'spec-2', 'specs', 'description']),
					innerImage: firstImage(itemFields, ['inner-image', 'inner-image-2']),
					swatch: schema.fields.swatch ? swatchHex(itemFields[schema.fields.swatch]) : undefined,
					swatch2: schema.fields.swatch2 ? swatchHex(itemFields[schema.fields.swatch2]) : undefined,
					value1: firstText(itemFields, [schema.fields.value1, 'value-1']),
					value2: firstText(itemFields, [schema.fields.value2, 'value-2']),
					helpText: firstText(itemFields, [schema.fields.tooltipText, 'tooltip-text']) || undefined,
					tags: resolveTags(itemFields, tagById, schema.fields.tags || 'tags'),
					mandatory: isSwitchOn(itemFields[mandatorySlug] ?? itemFields.mandatory),
					outOfStock: outOfStockOnRefs.includes(key),
					availableOnRefs,
					order: readOrder(itemFields, schema.fields.order || 'order'),
					...(colorCat
						? {
								category: colorCat.id,
								categoryLabel: colorCat.label,
								categorySpec: colorCat.spec,
								categoryOrder: colorCat.order,
							}
						: categoryRef
							? { category: categoryRef }
							: {}),
					...renderPayload(schemaForRender, itemFields, key),
				});
			}
		}

		for (const key of Object.keys(options)) {
			options[key].sort(byOptionOrder);
		}

		groups.push({
			id: schema.id,
			collectionId: targetCollectionId,
			label: f['label'] || schema.id,
			layout: layoutOf(f),
			section: sectionOf(f),
			required: !!f['required'],
			multi: !!f['multi-select'],
			order: Number(f['order']) || 99,
			render: schema.render,
			showName: schema.showName ?? false,
			...layoutGuide(f, PROJECT),
			options,
		});
	}

	if (!groups.some((g) => g.id === 'families') && modeItems.length > 0) {
		groups.push(makeFamiliesGroup({ layoutResolved: 'grid-2' }));
	}

	groups.sort((a, b) => a.order - b.order);

	const orderIndex = (slug) => {
		const i = preferredOrder.indexOf(slug);
		return i === -1 ? preferredOrder.length : i;
	};

	const variants = buildTypeItems
		.map((it) => {
			const fd = it.fieldData || {};
			const slug = fd.slug || it.slug || it.id;
			return {
				id: slug,
				cmsId: it.id,
				slug,
				label: fd.name || slug,
				name: fd.name || slug,
				basePrice: Number(fd['price-delta'] || fd.price || 0),
				sublabel: fd.description || '',
				image: imgUrl(fd.image || fd['small-image']),
				purchaseDescription: fd['purchase-description'] || '',
				essential: isSwitchOn(fd.essential),
				fieldData: fd,
			};
		})
		.sort((a, b) => orderIndex(a.slug) - orderIndex(b.slug));

	return {
		variants,
		families: modesData,
		buildTypes: buildTypesData,
		colorCategories,
		groups,
		preview: PROJECT.preview,
	};
}

/** Multi-ref (array), single ref (string), or {id}/{items} objects from the CMS. */
function asRefIds(value) {
	return asRefList(value)
		.map((raw) => {
			if (!raw) return '';
			if (typeof raw === 'string') return raw;
			return String(raw.id || raw._id || raw.slug || '');
		})
		.filter(Boolean);
}

function asRefList(value) {
	if (value == null || value === '') return [];
	if (Array.isArray(value)) return value;
	if (typeof value === 'object') {
		if (Array.isArray(value.items)) return value.items;
		if (value.id || value._id) return [value];
	}
	return [value];
}

function resolveTags(itemFields, tagById, preferredSlug) {
	if (!itemFields) return undefined;
	const raw = readRefField(itemFields, preferredSlug || 'tags') ?? itemFields.tags;
	if (raw == null || raw === '') return undefined;
	const list = asRefList(raw);
	const out = [];
	const seen = new Set();
	for (const item of list) {
		if (typeof item === 'string' && item && tagById[item]) {
			const t = tagById[item];
			if (seen.has(t.label)) continue;
			seen.add(t.label);
			out.push(t);
			continue;
		}
		if (item && typeof item === 'object' && (item.label || item.name) && !item.id && !item._id) {
			const label = String(item.label || item.name);
			if (!label || seen.has(label)) continue;
			seen.add(label);
			out.push({ label, icon: item.icon ? imgUrl(item.icon) : undefined });
			continue;
		}
		const id = typeof item === 'string' ? item : item?.id || item?._id || item?.slug;
		const t = (id && (tagById[id] || tagById[String(id).toLowerCase()])) || null;
		if (!t || seen.has(t.label)) continue;
		seen.add(t.label);
		out.push(t);
	}
	return out.length ? out : undefined;
}

function readRefField(itemFields, preferredSlug) {
	if (!itemFields || !preferredSlug) return undefined;
	if (itemFields[preferredSlug] != null && itemFields[preferredSlug] !== '') return itemFields[preferredSlug];
	const wanted = String(preferredSlug).toLowerCase();
	const found = Object.keys(itemFields).find((k) => {
		const n = k.toLowerCase().replace(/_/g, '-');
		return n === wanted || n.startsWith(`${wanted}-`);
	});
	return found ? itemFields[found] : undefined;
}

async function resolveFieldSlug(collectionId, wantedSlug, token, cache) {
	if (!wantedSlug) return wantedSlug;
	let fields = cache.get(collectionId);
	if (!fields) {
		try {
			const schema = await api(`/collections/${collectionId}`, token);
			fields = schema.fields || [];
		} catch {
			fields = [];
		}
		cache.set(collectionId, fields);
	}
	const wanted = String(wantedSlug).toLowerCase();
	const exact = fields.find((f) => String(f.slug || '').toLowerCase() === wanted);
	if (exact) return exact.slug;
	const byName = fields.find(
		(f) =>
			String(f.displayName || '')
				.toLowerCase()
				.replace(/\s+/g, '-') === wanted,
	);
	if (byName) return byName.slug;
	const prefix = fields.find((f) =>
		String(f.slug || '')
			.toLowerCase()
			.startsWith(wanted),
	);
	return prefix?.slug || wantedSlug;
}

const LAYOUT_MAP = {
	'1 per row': 'rows',
	'1-per-row': 'rows',
	1: 'rows',
	row: 'rows',
	rows: 'rows',
	'2 per row': 'grid-2',
	'2-per-row': 'grid-2',
	2: 'grid-2',
	'grid-2': 'grid-2',
	'3 per row': 'grid-3',
	'3-per-row': 'grid-3',
	3: 'grid-3',
	'grid-3': 'grid-3',
	'max per row': 'max',
	'max-per-row': 'max',
	max: 'max',
};

function optionChoiceMap(fields, slug) {
	const wanted = String(slug || 'layout').toLowerCase();
	const field = (fields || []).find((f) => String(f.slug || '').toLowerCase() === wanted);
	const options = field?.validations?.options || field?.options || [];
	const map = {};
	for (const o of options) {
		if (!o) continue;
		const name = String(o.name || o.label || '')
			.toLowerCase()
			.trim();
		if (o.id) map[o.id] = name;
		if (o.slug) map[o.slug] = name;
		if (name) map[name] = name;
	}
	return map;
}

function normalizeLayout(raw, choiceMap) {
	if (raw == null || raw === '') return 'rows';
	const value = typeof raw === 'object' ? raw.name || raw.label || raw.id || raw.slug : String(raw);
	const key = String(value || '').trim();
	const labelled = (choiceMap && (choiceMap[key] || choiceMap[key.toLowerCase()])) || key.toLowerCase();
	const compact = labelled.replace(/\s+/g, '-');
	return LAYOUT_MAP[labelled] || LAYOUT_MAP[compact] || 'rows';
}

// Layouts CMS "Section" is an Option field: "Step 1" / "Step 2" / "Step 3".
// The API stores option IDs, not those labels. 7e43bbdf is Step 3 (Accessoires),
// 4b1a31a0 is Step 2 (Onderdelen), 13141d61 is Step 1 (Ontwerp).
function normalizeSection(raw, choiceMap) {
	if (raw == null || raw === '') return 'step-1';
	const value = typeof raw === 'object' ? raw.name || raw.label || raw.id || raw.slug : String(raw);
	const key = String(value || '').trim();
	const labelled = String((choiceMap && (choiceMap[key] || choiceMap[key.toLowerCase()])) || key)
		.toLowerCase()
		.trim();
	const compact = labelled.replace(/\s+/g, '-');
	if (
		compact === 'step-1' ||
		compact === 'step1' ||
		compact.includes('ontwerp') ||
		compact.includes('your-bike') ||
		key.toLowerCase().includes('13141d61')
	) {
		return 'step-1';
	}
	if (compact === 'step-2' || compact === 'step2' || compact.includes('onderdelen') || key.toLowerCase().includes('4b1a31a0')) {
		return 'step-2';
	}
	if (compact === 'step-3' || compact === 'step3' || compact.includes('accessoires') || key.toLowerCase().includes('7e43bbdf')) {
		return 'step-3';
	}
	return 'step-1';
}

function resolveOutOfStockVariants(value, itemToVariant, variantIds) {
	return resolveVariantsFromRefs(value, itemToVariant, variantIds);
}

// available-on is a Multi-reference (array of Build Type item ids) or a single
// Reference (string). Empty → shown nowhere. Unknown ids are ignored.
function resolveVariantsFromRefs(value, itemToVariant, variantIds) {
	const ids = asRefList(value);
	const out = new Set();
	const keys = variantIds || [];

	for (const raw of ids) {
		if (!raw) continue;
		const id = typeof raw === 'string' ? raw : raw.id || raw._id || raw.slug;
		if (!id) continue;

		const mapped = itemToVariant[id] || itemToVariant[String(id).toLowerCase()];
		if (mapped && keys.includes(mapped)) {
			out.add(mapped);
			continue;
		}
		if (keys.includes(id)) {
			out.add(id);
			continue;
		}
		const needle = String(mapped || id).toLowerCase();
		const hit = keys.find((k) => String(k).toLowerCase() === needle);
		if (hit) out.add(hit);
	}

	return [...out];
}

function renderPayload(g, f, vid) {
	switch (g.render) {
		case 'layer': {
			const mapKeys = g.fields?.imageByVariant || {};
			let slugName = mapKeys[vid];

			if (!slugName) {
				const matchedKey = Object.keys(mapKeys).find((k) => vid === k || vid.endsWith(k) || k.endsWith(vid));
				if (matchedKey) slugName = mapKeys[matchedKey];
			}

			let rawImg = undefined;

			if (slugName) {
				rawImg = f[slugName];
				if (!rawImg) {
					const normalizedSlug = slugName.replace(/---+/g, '-');
					rawImg = f[normalizedSlug];
				}
				if (!rawImg) {
					const cleanTarget = slugName.toLowerCase().replace(/[^a-z0-9]/g, '');
					const foundKey = Object.keys(f).find((k) => {
						const n = k.toLowerCase().replace(/_/g, '-');
						if (n === 'inner-image' || n.startsWith('inner-')) return false;
						const cleanKey = n.replace(/[^a-z0-9]/g, '');
						return cleanKey === cleanTarget;
					});
					if (foundKey) rawImg = f[foundKey];
				}
			}

			if (!rawImg) {
				const imageSlug = g.fields?.image || 'image';
				rawImg = (imageSlug && f[imageSlug]) || f['image'];
				if (!rawImg && !g.fields?.image2) rawImg = f['image-2'];
			}

			const image2Slug = g.fields?.image2;
			const image2 = image2Slug ? imgUrl(f[image2Slug] || f['image-2']) : undefined;
			return { image: imgUrl(rawImg), ...(image2 ? { image2 } : {}) };
		}
		case 'part': {
			const mapKeys = g.fields?.glbByVariant || {};
			let slugName = mapKeys[vid];
			if (!slugName) {
				const matchedKey = Object.keys(mapKeys).find((k) => vid === k || vid.endsWith(k) || k.endsWith(vid));
				if (matchedKey) slugName = mapKeys[matchedKey];
			}

			let rawGlb = slugName ? f[slugName] : undefined;
			if (!rawGlb && slugName) {
				const normalizedSlug = slugName.replace(/---+/g, '-');
				rawGlb = f[normalizedSlug];
			}
			if (!rawGlb) {
				rawGlb = g.fields?.glb && f[g.fields.glb] ? f[g.fields.glb] : f['glb'];
			}

			return {
				glbUrl: linkOrImg(rawGlb),
				node: g.node,
			};
		}
		case 'material':
			return {
				target: g.target,
				hex: g.fields?.hex ? colorHex(f[g.fields.hex]) : undefined,
				variant: g.fields?.materialVariant ? f[g.fields.materialVariant] : undefined,
			};
		case 'toggle':
			return { node: g.node };
		default:
			return {};
	}
}

function imgUrl(v) {
	if (!v) return '';
	if (Array.isArray(v)) return imgUrl(v[0]);
	if (typeof v === 'string') return v;
	return v.url || v.src || v.href || v.file?.url || '';
}

function isSwitchOn(value) {
	return value === true || value === 'true' || value === 1 || value === '1';
}

/** CMS Number "Order": empty → sort last. 0 and up sort lowest to highest. */
function readOrder(fields, slug) {
	if (!fields) return undefined;
	const keys = [slug, 'order-2', 'order'].filter(Boolean);
	const seen = new Set();
	for (const key of keys) {
		if (seen.has(key)) continue;
		seen.add(key);
		const raw = fields[key];
		if (raw == null || raw === '') continue;
		const n = Number(raw);
		if (Number.isFinite(n)) return n;
	}
	return undefined;
}

/** CMS Number price / price-delta: empty or missing → undefined (no badge). Explicit 0 is kept. */
function readPrice(fields, slugs) {
	if (!fields) return undefined;
	for (const slug of slugs || []) {
		if (!slug) continue;
		const raw = fields[slug];
		if (raw == null || raw === '') continue;
		const n = Number(raw);
		if (Number.isFinite(n)) return n;
	}
	return undefined;
}

function optionSortKey(order) {
	const n = Number(order);
	if (order == null || order === '' || !Number.isFinite(n)) return Number.POSITIVE_INFINITY;
	return n;
}

function byOptionOrder(a, b) {
	const ao = optionSortKey(a.order);
	const bo = optionSortKey(b.order);
	if (ao !== bo) return ao - bo;
	return (Number(a.price) || 0) - (Number(b.price) || 0);
}

function layoutGuide(fields, PROJECT) {
	const L = PROJECT?.layouts || {};
	const helpText = firstText(fields, [L.helpTextField, 'help-text']);
	const col1 = firstText(fields, [L.guideCol1Field, 'guide----column-1', 'guide-column-1']);
	const col2 = firstText(fields, [L.guideCol2Field, 'guide----column-2', 'guide-column-2']);
	const note = firstText(fields, [L.noteField, 'note', 'note-2']);
	const linkText = firstText(fields, [L.linkTextField, 'link-text']);
	const rawGuide = fields[L.guideField || 'guide'] ?? fields.guide;
	const rawSelectedByDefault =
		fields[L.selectedByDefaultField || 'selected-by-default'] ??
		fields['selected-by-default'] ??
		fields['selected-by-default-2'] ??
		fields['select-by-default'] ??
		fields.selectedByDefault ??
		fields[Object.keys(fields).find((k) => /selected.*default/i.test(k)) || ''];
	return {
		helpText: helpText || undefined,
		guide: isSwitchOn(rawGuide),
		guideColumn1: col1 || undefined,
		guideColumn2: col2 || undefined,
		note: note || undefined,
		linkText: linkText || undefined,
		selectedByDefault: isSwitchOn(rawSelectedByDefault),
	};
}

function firstText(fields, slugs) {
	if (!fields) return undefined;
	for (const slug of slugs) {
		if (!slug) continue;
		const v = fields[slug];
		if (v == null || v === '') continue;
		const text = String(v).trim();
		if (text) return text;
	}
	return undefined;
}

function firstImage(fields, slugs) {
	if (!fields) return undefined;
	const wanted = (slugs || []).filter(Boolean).map((s) => String(s).toLowerCase().replace(/_/g, '-'));
	const lookingForInner = wanted.some((w) => w.includes('inner'));
	for (const slug of slugs || []) {
		if (!slug) continue;
		const url = imgUrl(fields[slug]);
		if (url) return url;
	}
	for (const key of Object.keys(fields)) {
		const n = key.toLowerCase().replace(/_/g, '-');
		if (!lookingForInner && (n === 'inner-image' || n.startsWith('inner-'))) continue;
		if (!wanted.some((w) => n === w || n.startsWith(`${w}-`))) continue;
		const url = imgUrl(fields[key]);
		if (url) return url;
	}
	return undefined;
}

function linkOrImg(v) {
	if (!v) return '';
	if (typeof v === 'string') return v;
	return v.url || v.href || '';
}

function colorHex(v) {
	return typeof v === 'string' ? v : v?.hex || v?.value || '';
}

function swatchHex(v) {
	const hex = colorHex(v);
	return hex || undefined;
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

async function listAllSafe(collectionId, token) {
	if (!collectionId) return [];
	try {
		return await listAll(collectionId, token);
	} catch {
		return [];
	}
}
