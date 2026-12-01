const WF_API = 'https://api.webflow.com/v2';
const KV_KEY = 'config:v5';
const GALLERY_SLOT_SLUGS = ['gallery-1', 'gallery-2', 'gallery-3'];

function desiredPreviewMode(PROJECT) {
	return PROJECT?.preview?.mode === 'scroll' ? 'scroll' : 'stack';
}

function configNeedsRebuild(parsed, PROJECT) {
	if (!parsed || parsed.copy == null || parsed.hasStepField == null || parsed.preview?.mode == null) return true;
	if (parsed.preview.mode !== desiredPreviewMode(PROJECT)) return true;
	const groups = parsed.groups || [];
	for (const g of groups) {
		const buckets = Object.values(g.options || {});
		for (const opts of buckets) {
			if (!Array.isArray(opts) || opts.length === 0) continue;
			if (!Array.isArray(opts[0].gallery)) return true;
			return false;
		}
	}
	return false;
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

			try {
				if (url.pathname === '/config' && request.method === 'GET') {
					let json = await env.CONFIG_KV.get(KV_KEY);
					let parsed = null;
					try {
						parsed = json ? JSON.parse(json) : null;
					} catch {
						parsed = null;
					}
					if (configNeedsRebuild(parsed, PROJECT)) {
						parsed = await buildConfig(PROJECT, env);
						json = JSON.stringify(parsed);
						await env.CONFIG_KV.put(KV_KEY, json);
					}
					return new Response(json, {
						headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=30, s-maxage=30' },
					});
				}
				if (url.pathname === '/rebuild' && request.method === 'POST') {
					if (url.searchParams.get('key') !== env.WEBHOOK_KEY) return new Response('Forbidden', { status: 403, headers: cors });
					await rebuild(PROJECT, env);
					return new Response('ok', { headers: cors });
				}
			} catch (err) {
				console.error(err);
				const message = err instanceof Error ? err.message : String(err);
				return new Response(JSON.stringify({ error: message }), {
					status: 500,
					headers: { ...cors, 'Content-Type': 'application/json' },
				});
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
	if (!env.CONFIG_KV) throw new Error('CONFIG_KV binding is missing');
	if (!token) throw new Error('WEBFLOW_TOKEN is not set');
	const collectionFieldsCache = new Map();
	const registry = PROJECT.registry || PROJECT.layouts || {};
	const rf = registry.fields || {};
	const registryId = registry.collectionId;
	if (!registryId) throw new Error('PROJECT.registry.collectionId is required');

	const registryItems = await listAll(registryId, token);

	const idField = rf.collectionId || registry.idField || 'collection-id';
	const labelField = rf.label || registry.labelField || 'label';
	const orderField = rf.order || registry.orderField || 'order';
	const multiField = rf.multi || registry.multiField || 'multi-select';
	const requiredField = rf.required || registry.requiredField || 'required';
	const parentField = rf.parent || registry.parentField || 'parent';
	const stepField = rf.step || registry.stepField || 'step';
	const layoutField = rf.layout || registry.layoutField || 'layout';

	const settingsSchema = await collectionSchema(registryId, token, collectionFieldsCache);
	const hasStepField = schemaHasField(settingsSchema, [stepField, 'step']);

	const rows = [];
	for (const item of registryItems) {
		const f = item.fieldData || {};
		const rawCollectionId = f[idField] || f['collection-id'] || f.collectionId;
		const targetCollectionId = asRefIds(rawCollectionId)[0] || (typeof rawCollectionId === 'string' ? rawCollectionId.trim() : '');
		if (!targetCollectionId) continue;
		const schema = await collectionSchema(targetCollectionId, token, collectionFieldsCache);
		const stepRaw = readSettingsOption(f, [stepField, 'step'], settingsSchema);
		rows.push({
			itemId: item.id || item._id,
			targetCollectionId,
			schema,
			fields: autoFields(schema.fields),
			label: firstText(f, [labelField, 'label', 'name']) || schema.displayName || schema.slug,
			order: Number(f[orderField] ?? f.order) || 99,
			multi: isSwitchOn(f[multiField] ?? f['multi-select']),
			required: isSwitchOn(f[requiredField] ?? f.required),
			parentRaw: f[parentField] ?? f.parent,
			stepId: hasStepField ? normalizeStep(stepRaw) : '',
			stepLabel: hasStepField ? stepLabelFor(stepRaw) : '',
			layout: mapSettingsLayout(readSettingsOption(f, [layoutField, 'layout'], settingsSchema)),
			guide: layoutGuide(f, PROJECT),
			raw: f,
		});
	}
	rows.sort((a, b) => a.order - b.order);

	const baseRow = rows.find((r) => !r.fields.availableOn) || rows[0];
	const buildTypeCollectionId = baseRow?.targetCollectionId || '';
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
	}

	const allVariantKeys = Array.from(
		new Set(buildTypeItems.map((v) => v.fieldData?.slug || v.slug).filter(Boolean)),
	);
	if (allVariantKeys.length === 0) allVariantKeys.push('_all');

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
				sublabel: stripHtml(fd.description || fd.spec || '', { breaks: true }),
				image: imgUrl(fd.image || fd['small-image'] || fd['inner-image']),
				order: readOrder(fd, 'order'),
				fieldData: fd,
			};
		})
		.sort(byOptionOrder);

	const groups = [];
	for (const row of rows) {
		const fields = row.fields;
		const items = await listAll(row.targetCollectionId, token);
		const options = Object.fromEntries(allVariantKeys.map((id) => [id, []]));
		const alwaysAvailable = !fields.availableOn || row.targetCollectionId === buildTypeCollectionId;
		const availableOnSlug = alwaysAvailable
			? ''
			: await resolveFieldSlug(row.targetCollectionId, fields.availableOn, token, collectionFieldsCache);
		const outOfStockSlug = fields.outOfStockOn
			? await resolveFieldSlug(row.targetCollectionId, fields.outOfStockOn, token, collectionFieldsCache)
			: '';
		const overlayImageSlug = fields.image
			? await resolveFieldSlug(row.targetCollectionId, fields.image, token, collectionFieldsCache)
			: '';
		const overlayGallerySlug = fields.gallery
			? await resolveFieldSlug(row.targetCollectionId, fields.gallery, token, collectionFieldsCache)
			: '';
		const mandatorySlug = fields.mandatory
			? await resolveFieldSlug(row.targetCollectionId, fields.mandatory, token, collectionFieldsCache)
			: '';
		const schemaForRender = {
			id: row.schema.slug,
			render: 'layer',
			fields: {
				...fields,
				image: overlayImageSlug,
				gallery: overlayGallerySlug,
			},
		};

		for (const item of items) {
			const itemFields = item.fieldData || {};
			const rawAvailableOn = readRefField(itemFields, availableOnSlug);
			const availableOnBuildTypes = resolveVariantsFromRefs(rawAvailableOn, itemToVariant, allVariantKeys);
			const rawAvailableOnIds = asRefIds(rawAvailableOn);
			const outOfStockOnRefs = outOfStockSlug
				? resolveOutOfStockVariants(readRefField(itemFields, outOfStockSlug), itemToVariant, allVariantKeys)
				: [];

			let bucketKeys = availableOnBuildTypes;
			let availableOnRefs = availableOnBuildTypes;
			if (alwaysAvailable) {
				bucketKeys = allVariantKeys;
				availableOnRefs = [];
			} else if (availableOnBuildTypes.length === 0 && rawAvailableOnIds.length > 0) {
				bucketKeys = allVariantKeys.slice();
				availableOnRefs = rawAvailableOnIds;
			}

			for (const key of bucketKeys) {
				if (!options[key]) options[key] = [];
				options[key].push({
					id: item.id || item._id,
					slug: itemFields.slug,
					cmsId: item.id || item._id,
					label: itemFields[fields.label] || itemFields.name || '',
					fieldName: firstText(itemFields, [fields.fieldName, 'field-name']),
					price: readPrice(itemFields, [fields.price, 'price-delta', 'price']),
					sublabel: firstText(itemFields, [fields.sublabel, 'spec', 'description'], { breaks: true }),
					innerImage: firstImage(itemFields, [fields.innerImage, 'inner-image', 'small-image']),
					swatch: fields.swatch ? swatchHex(itemFields[fields.swatch]) : undefined,
					swatch2: fields.swatch2 ? swatchHex(itemFields[fields.swatch2]) : undefined,
					value1: firstText(itemFields, [fields.value1, 'value-1']),
					value2: firstText(itemFields, [fields.value2, 'value-2']),
					helpText: firstText(itemFields, ['tooltip-text', 'help-text']) || undefined,
					tags: resolveTags(itemFields, {}, fields.tags || 'tags'),
					mandatory: isSwitchOn(itemFields[mandatorySlug] ?? itemFields.mandatory),
					outOfStock: outOfStockOnRefs.includes(key),
					availableOnRefs,
					order: readOrder(itemFields, fields.order || 'order'),
					...renderPayload(schemaForRender, itemFields, key),
				});
			}
		}

		for (const key of Object.keys(options)) options[key].sort(byOptionOrder);

		const parent = resolveParentSlug(row.parentRaw, rows);
		groups.push({
			id: row.schema.slug || row.targetCollectionId,
			collectionId: row.targetCollectionId,
			collectionSlug: row.schema.slug || row.targetCollectionId,
			label: row.label,
			required: row.required,
			multi: row.multi,
			order: row.order,
			parent: parent || undefined,
			step: row.stepId || undefined,
			section: row.stepLabel || undefined,
			layout: row.layout || undefined,
			hasImageField: groupHasImageField(row.fields, options),
			render: 'layer',
			showName: false,
			...row.guide,
			options,
		});
	}

	groups.sort((a, b) => a.order - b.order);

	const layers = [];
	for (const g of groups) {
		if (!g.hasImageField) continue;
		layers.push(g.id);
	}

	const sections = [];
	const seenSection = new Set();
	if (hasStepField) {
		for (const g of groups) {
			if (g.parent) continue;
			const id = g.step || 'step-1';
			if (!id || seenSection.has(id)) continue;
			seenSection.add(id);
			sections.push({ id, label: g.section || stepLabelFor(id) });
		}
		sections.sort((a, b) => stepSortKey(a.id) - stepSortKey(b.id));
	}

	const copy = await loadCopy(PROJECT, token, registryId, collectionFieldsCache);

	return {
		variants,
		groups,
		baseGroupId: baseRow?.schema.slug || groups[0]?.id || '',
		sections,
		hasStepField,
		preview: {
			type: 'imageStack',
			mode: PROJECT.preview?.mode === 'scroll' ? 'scroll' : 'stack',
			layers,
		},
		copy: copy || { nl: {}, en: {} },
	};
}

async function collectionSchema(collectionId, token, cache) {
	const key = `schema:${collectionId}`;
	if (cache.has(key)) return cache.get(key);
	try {
		const schema = await api(`/collections/${collectionId}`, token);
		const out = {
			id: schema.id || collectionId,
			slug: schema.slug || collectionId,
			displayName: schema.displayName || schema.slug || '',
			fields: schema.fields || [],
			siteId: schema.siteId || schema.site?.id || '',
		};
		cache.set(key, out);
		cache.set(collectionId, out.fields);
		return out;
	} catch {
		const out = { id: collectionId, slug: collectionId, displayName: '', fields: [], siteId: '' };
		cache.set(key, out);
		cache.set(collectionId, []);
		return out;
	}
}

const COPY_COLLECTION_SLUGS = ['copy', 'copies', 'configurator-copy', 'ui-copy'];

function isCopyCollection(c) {
	const slug = String(c?.slug || '')
		.toLowerCase()
		.trim();
	const name = String(c?.displayName || c?.name || '')
		.toLowerCase()
		.trim();
	if (COPY_COLLECTION_SLUGS.includes(slug) || COPY_COLLECTION_SLUGS.includes(name)) return true;
	if (slug.startsWith('copy-') || slug.endsWith('-copy') || slug.endsWith('-copies')) return true;
	if (/(^|[\s—\-_])cop(y|ies)($|[\s—\-_])/.test(name)) return true;
	return false;
}

async function resolveSiteId(PROJECT, token, registryId, cache) {
	if (PROJECT.siteId) return PROJECT.siteId;
	const settings = await collectionSchema(registryId, token, cache);
	if (settings.siteId) return settings.siteId;
	for (const origin of PROJECT.allowOrigins || []) {
		try {
			const html = await fetch(origin, { redirect: 'follow' }).then((r) => r.text());
			const m = String(html || '').match(/data-wf-site=["']([^"']+)/);
			if (m?.[1]) return m[1];
		} catch (err) {
			console.error('copy: origin site id failed', origin, err);
		}
	}
	try {
		const listed = await api('/sites', token);
		const sites = listed.sites || (Array.isArray(listed) ? listed : []);
		if (sites[0]?.id) return sites[0].id;
	} catch (err) {
		console.error('copy: list sites failed', err);
	}
	return '';
}

async function loadCopy(PROJECT, token, registryId, cache) {
	try {
		let copyId = PROJECT.copy?.collectionId || '';
		if (!copyId) {
			const siteId = await resolveSiteId(PROJECT, token, registryId, cache);
			if (!siteId) {
				console.error('copy skipped: no siteId (collection GET has none; token needs sites:read or PROJECT.siteId)');
				return { nl: {}, en: {} };
			}
			const listed = await api(`/sites/${siteId}/collections`, token);
			const cols = listed.collections || listed.items || (Array.isArray(listed) ? listed : []);
			const hit = cols.find(isCopyCollection);
			if (!hit) {
				console.error(
					'copy collection not found. slugs:',
					cols.map((c) => c.slug).join(', '),
				);
			}
			copyId = hit?.id || '';
		}
		if (!copyId) return { nl: {}, en: {} };
		const items = await listAllSafe(copyId, token);
		return copyFromItems(items, PROJECT.copy?.fields || {});
	} catch (err) {
		console.error('copy collection skipped', err);
		return { nl: {}, en: {} };
	}
}

function kebabToCamel(raw) {
	return String(raw || '')
		.trim()
		.replace(/[-_]+([a-z0-9])/gi, (_, c) => c.toUpperCase())
		.replace(/[^a-zA-Z0-9]/g, '');
}

function camelToKebab(raw) {
	return String(raw || '')
		.replace(/([a-z0-9])([A-Z])/g, '$1-$2')
		.replace(/_/g, '-')
		.toLowerCase();
}

function looksLikeCopyKey(raw) {
	return /^[A-Za-z][A-Za-z0-9_-]*$/.test(String(raw || '').trim());
}

function copyKeyAliases(primary, extra) {
	const out = new Set();
	for (const raw of [primary, ...(extra || [])]) {
		const s = String(raw || '').trim();
		if (!s) continue;
		out.add(s);
		const camel = kebabToCamel(s);
		if (camel) out.add(camel);
		const kebab = camelToKebab(camel || s);
		if (kebab) out.add(kebab);
		if (camel) out.add(camel.toLowerCase());
	}
	return [...out];
}

function copyFromItems(items, fields) {
	const keyField = fields.key || 'key';
	const nlField = fields.nl || 'nl';
	const enField = fields.en || 'en';
	const textField = fields.text || 'text';
	const nl = {};
	const en = {};
	for (const item of items || []) {
		const fd = item.fieldData || {};
		const rawSlug = String(fd.slug || item.slug || '').trim();
		const nameText = stripHtml(fd.name || fd.displayName || '') || '';
		const explicitKey = firstText(fd, [keyField, 'key']);
		const keySource = explicitKey || (looksLikeCopyKey(nameText) ? nameText : '') || rawSlug;
		const key = kebabToCamel(keySource);
		if (!key) continue;
		const nameLooksLikeKey = looksLikeCopyKey(nameText);
		const shared = stripHtml(fd[textField] ?? fd.text ?? '') || (nameLooksLikeKey ? '' : nameText);
		const nlText = stripHtml(fd[nlField] ?? fd.nl ?? fd.dutch ?? '') || shared;
		const enText = stripHtml(fd[enField] ?? fd.en ?? fd.english ?? '') || shared;
		const aliases = copyKeyAliases(key, [rawSlug, nameText, camelToKebab(nameText)]);
		if (nlText) for (const a of aliases) nl[a] = nlText;
		if (enText) for (const a of aliases) en[a] = enText;
	}
	return { nl, en };
}

function fieldTypeName(f) {
	return String(f?.type || '')
		.toLowerCase()
		.replace(/[^a-z]/g, '');
}

function isInnerMediaSlug(slug) {
	const s = String(slug || '').toLowerCase();
	return s.includes('inner') || s.startsWith('small-') || s.includes('swatch') || s.includes('thumb');
}

function isMultiImageType(f) {
	const t = fieldTypeName(f);
	return t === 'multiimage' || t === 'imageset' || t === 'gallery';
}

function isSingleImageType(f) {
	const t = fieldTypeName(f);
	return t === 'image' || t === 'imageresource' || t === 'imageref';
}

function isGallerySlotSlug(slug) {
	return GALLERY_SLOT_SLUGS.includes(String(slug || '').toLowerCase());
}

function pickGallerySlug(schemaFields) {
	const fields = schemaFields || [];
	const named = fields.find((f) => ['gallery', 'images', 'photos'].includes(String(f.slug || '').toLowerCase()));
	if (named) return named.slug;
	const multi = fields.find((f) => isMultiImageType(f) && !isInnerMediaSlug(f.slug) && !isGallerySlotSlug(f.slug));
	return multi ? multi.slug : '';
}

function pickGallerySlotSlugs(schemaFields) {
	const slugs = new Set((schemaFields || []).map((f) => String(f.slug || '').toLowerCase()));
	return GALLERY_SLOT_SLUGS.filter((s) => slugs.has(s));
}

function pickImageSlug(schemaFields, gallerySlug) {
	const fields = schemaFields || [];
	const named = fields.find((f) => String(f.slug || '').toLowerCase() === 'image' && f.slug !== gallerySlug && !isGallerySlotSlug(f.slug));
	if (named) return named.slug;
	const single = fields.find(
		(f) => isSingleImageType(f) && !isInnerMediaSlug(f.slug) && f.slug !== gallerySlug && !isGallerySlotSlug(f.slug),
	);
	return single ? single.slug : '';
}

function readOptionGallery(f, fields) {
	const gallerySlug = fields?.gallery;
	if (gallerySlug) {
		const urls = imgUrls(f[gallerySlug] || f.gallery);
		if (urls.length) return urls;
	} else {
		const urls = imgUrls(f.gallery);
		if (urls.length) return urls;
	}
	const slots = fields?.gallerySlots?.length ? fields.gallerySlots : GALLERY_SLOT_SLUGS;
	const out = [];
	const seen = new Set();
	for (const slug of slots) {
		for (const url of imgUrls(f[slug])) {
			if (seen.has(url)) continue;
			seen.add(url);
			out.push(url);
		}
	}
	return out;
}

function groupHasImageField(fields, options) {
	if (fields?.gallery || fields?.image || (fields?.gallerySlots && fields.gallerySlots.length)) return true;
	for (const opts of Object.values(options || {})) {
		if (!Array.isArray(opts)) continue;
		for (const o of opts) {
			if ((o.gallery && o.gallery.length) || o.image) return true;
		}
	}
	return false;
}

function autoFields(schemaFields) {
	const slugs = (schemaFields || []).map((f) => String(f.slug || ''));
	const has = (s) => slugs.includes(s);
	const pick = (...cands) => cands.find(has) || '';
	const gallery = pickGallerySlug(schemaFields);
	const gallerySlots = pickGallerySlotSlugs(schemaFields);
	const image = pickImageSlug(schemaFields, gallery);
	return {
		label: pick('name') || 'name',
		price: pick('price-delta', 'price'),
		availableOn: pick('available-on', 'available-on-2'),
		outOfStockOn: pick('out-of-stock-on'),
		gallery,
		gallerySlots,
		image,
		swatch: pick('swatch'),
		swatch2: pick('swatch-2'),
		sublabel: pick('spec', 'description', 'specs'),
		innerImage: pick('inner-image', 'small-image', 'inner-image-2'),
		fieldName: pick('field-name'),
		tags: pick('tags'),
		mandatory: pick('mandatory'),
		category: pick('category'),
		order: pick('order', 'order-2'),
		value1: pick('value-1'),
		value2: pick('value-2'),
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
			}

			const gallery = readOptionGallery(f, g.fields);
			const image = gallery[0] || imgUrl(rawImg);
			if (image && !gallery.includes(image)) gallery.unshift(image);
			return { image, gallery };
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

function imgUrls(v) {
	if (!v) return [];
	const list = Array.isArray(v) ? v : [v];
	const out = [];
	const seen = new Set();
	for (const item of list) {
		const url = imgUrl(item);
		if (!url || seen.has(url)) continue;
		seen.add(url);
		out.push(url);
	}
	return out;
}

function isSwitchOn(value) {
	if (value === true || value === 1 || value === '1') return true;
	const s = String(value || '')
		.trim()
		.toLowerCase();
	return s === 'true' || s === 'yes' || s === 'on';
}

/** Switch present → on/off. Missing field → defaultValue. */
function readOptionalSwitch(fields, slugs, defaultValue) {
	if (!fields) return defaultValue;
	for (const slug of slugs || []) {
		if (!slug) continue;
		if (!Object.prototype.hasOwnProperty.call(fields, slug)) continue;
		const raw = fields[slug];
		if (raw == null || raw === '') return defaultValue;
		return isSwitchOn(raw);
	}
	return defaultValue;
}

function slugifySection(raw) {
	return String(raw || '')
		.toLowerCase()
		.trim()
		.replace(/\s+/g, '-')
		.replace(/[^a-z0-9-]/g, '');
}

function schemaHasField(schema, slugs) {
	const wanted = (slugs || []).map((s) => String(s || '').toLowerCase().trim()).filter(Boolean);
	return (schema?.fields || []).some((f) => {
		const slug = String(f.slug || '').toLowerCase();
		const name = String(f.displayName || f.name || '')
			.toLowerCase()
			.trim();
		return wanted.includes(slug) || wanted.includes(name);
	});
}

function optionText(value) {
	if (value == null || value === '') return '';
	if (typeof value === 'string' || typeof value === 'number') return stripHtml(value);
	if (typeof value === 'object') {
		return stripHtml(value.name || value.label || value.slug || value.text || '');
	}
	return stripHtml(value);
}

function readSettingsOption(fields, slugs, schema) {
	if (!fields) return '';
	const schemaFields = schema?.fields || [];
	for (const wanted of slugs || []) {
		if (!wanted) continue;
		const needle = String(wanted).toLowerCase();
		const field = schemaFields.find(
			(f) =>
				String(f.slug || '').toLowerCase() === needle ||
				String(f.displayName || f.name || '')
					.toLowerCase()
					.trim() === needle,
		);
		const key = field?.slug || wanted;
		if (fields[key] == null || fields[key] === '') continue;
		const raw = fields[key];
		const text = optionText(raw);
		const options = field?.validations?.options || [];
		const hit = options.find(
			(o) => o.id === raw || o.id === text || String(o.name || '').toLowerCase() === text.toLowerCase(),
		);
		if (hit?.name) return String(hit.name);
		if (text) return text;
	}
	return '';
}

function normalizeStep(raw) {
	const compact = String(raw || '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '');
	if (!compact || compact === 'step1' || compact === '1') return 'step-1';
	if (compact === 'step2' || compact === '2') return 'step-2';
	if (compact === 'step3' || compact === '3') return 'step-3';
	return slugifySection(raw) || 'step-1';
}

function stepLabelFor(raw) {
	const id = normalizeStep(raw);
	if (id === 'step-1') return 'Step 1';
	if (id === 'step-2') return 'Step 2';
	if (id === 'step-3') return 'Step 3';
	return String(raw || '').trim() || id;
}

function stepSortKey(id) {
	if (id === 'step-1') return 1;
	if (id === 'step-2') return 2;
	if (id === 'step-3') return 3;
	return 99;
}

/** Settings Layout option → Worker layout. */
function mapSettingsLayout(raw) {
	const t = String(raw || '')
		.toLowerCase()
		.replace(/[_-]+/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
	if (!t) return '';
	if (t.includes('color') || t.includes('colour') || t === 'swatch') return 'swatch';
	if (/\b3\b/.test(t) || t.includes('3 per')) return 'grid-3';
	if (/\b2\b/.test(t) || t.includes('2 per')) return 'grid-2';
	if (/\b1\b/.test(t) || t.includes('1 per') || t.includes('row')) return 'rows';
	return '';
}

/** Settings `parent`: item ref, collection id, or collection slug. */
function resolveParentSlug(raw, rows) {
	if (raw == null || raw === '') return '';
	const needles = asRefIds(raw);
	if (typeof raw === 'string' && raw.trim() && !needles.includes(raw.trim())) needles.push(raw.trim());
	if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
		if (raw.slug) needles.push(String(raw.slug));
		if (raw.name) needles.push(String(raw.name));
	}
	for (const n of needles) {
		const key = String(n).toLowerCase();
		const hit = rows.find((r) =>
			[r.itemId, r.targetCollectionId, r.schema?.slug, r.schema?.id, r.label]
				.filter(Boolean)
				.some((x) => String(x).toLowerCase() === key),
		);
		if (hit) return hit.schema?.slug || hit.targetCollectionId;
	}
	const text = needles.find((n) => n && !/^[0-9a-f]{24,}$/i.test(String(n)));
	return text ? String(text) : '';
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
	const L = PROJECT?.registry || PROJECT?.layouts || {};
	const F = L.fields || {};
	const helpText = firstText(fields, [F.helpText, L.helpTextField, 'help-text']);
	const col1 = firstText(fields, [F.guideCol1, L.guideCol1Field, 'guide----column-1', 'guide-column-1']);
	const col2 = firstText(fields, [F.guideCol2, L.guideCol2Field, 'guide----column-2', 'guide-column-2']);
	const note = firstText(fields, [F.note, L.noteField, 'note', 'note-2']);
	const linkText = firstText(fields, [F.linkText, L.linkTextField, 'link-text']);
	const rawGuide = fields[F.guide || L.guideField || 'guide'] ?? fields.guide;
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

function firstText(fields, slugs, opts) {
	if (!fields) return undefined;
	for (const slug of slugs) {
		if (!slug) continue;
		const v = fields[slug];
		if (v == null || v === '') continue;
		const text = stripHtml(v, opts);
		if (text) return text;
	}
	return undefined;
}

/** Rich-text CMS fields arrive as HTML. Option specs keep line breaks; other fields collapse to one line. */
function stripHtml(value, opts) {
	if (value == null || value === '') return '';
	let s = '';
	if (typeof value === 'string') s = value;
	else if (typeof value === 'object') {
		if (typeof value.text === 'string' && value.text) s = value.text;
		else if (typeof value.html === 'string') s = value.html;
		else s = String(value);
	} else s = String(value);
	const keepBreaks = !!(opts && opts.breaks);
	if (keepBreaks) {
		s = s.replace(/<br\s*\/?>/gi, '\n');
		s = s.replace(/<\/(p|div|li|h[1-6]|ul|ol)>/gi, '\n');
		s = s.replace(/<[^>]+>/g, '');
	} else {
		s = s.replace(/<br\s*\/?>/gi, ' ');
		s = s.replace(/<\/(p|div|li|h[1-6])>/gi, ' ');
		s = s.replace(/<[^>]+>/g, '');
	}
	s = s
		.replace(/&nbsp;/gi, ' ')
		.replace(/&amp;/g, '&')
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'");
	if (keepBreaks) {
		s = s.replace(/[^\S\n]+/g, ' ');
		s = s.replace(/ *\n */g, '\n');
		s = s.replace(/\n{3,}/g, '\n\n');
		return s.trim();
	}
	return s.replace(/\s+/g, ' ').trim();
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
	if (!collectionId || String(collectionId).startsWith('TODO-')) return [];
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
