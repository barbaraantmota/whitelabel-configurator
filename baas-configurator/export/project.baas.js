import { LeaseError, resolveBuild, productCode, productOmschrijving, addonLabels, specSheet } from './resolve.baas.js';

function parseDob(raw) {
	const s = String(raw || '').trim();
	if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
	const m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
	if (!m) return '';
	return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}

function parseLooptijd(raw) {
	const n = Number(raw);
	if (n === 35) return 36;
	return n;
}

function field(body, ...keys) {
	const klant = body?.klant && typeof body.klant === 'object' ? body.klant : {};
	const persoon = klant.persoon && typeof klant.persoon === 'object' ? klant.persoon : {};
	const adres = klant.adres && typeof klant.adres === 'object' ? klant.adres : {};
	for (const key of keys) {
		const v = body?.[key] ?? klant[key] ?? persoon[key] ?? adres[key];
		if (v != null && String(v).trim() !== '') return String(v).trim();
	}
	return '';
}

/** Price + availability live here. Core only relays the resulting partner payload. */
export function buildLeaseApplication(config, body, opts = {}) {
	if (!body || typeof body !== 'object') throw new LeaseError(400, 'onvolledig', 'Missing body');
	const referentie = String(body.referentie || '').trim();
	if (!referentie) throw new LeaseError(400, 'onvolledig', 'Missing referentie');

	const looptijd = parseLooptijd(body.looptijd ?? body.Huurtermijn);
	if (![36, 48, 60].includes(looptijd)) throw new LeaseError(400, 'onvolledig', 'Invalid looptijd');

	const resolved = resolveBuild(config, body.selection ?? body.search ?? body);
	if (resolved.empty) throw new LeaseError(400, 'onvolledig', 'Missing selection');
	if (!resolved.ok) throw new LeaseError(400, 'onvolledig', resolved.error || 'unresolved');

	const qtyRaw = Number(body.qty ?? body.quantity ?? 1);
	const qty = Number.isFinite(qtyRaw) && qtyRaw >= 1 ? Math.min(5, Math.round(qtyRaw)) : 1;
	const unitTotal = Number(resolved.total) || 0;
	const grandTotal = Math.round(unitTotal * qty * 100) / 100;

	const displayed = Number(body.displayedTotal);
	if (!Number.isFinite(displayed) || Math.round(displayed) !== Math.round(grandTotal)) {
		throw new LeaseError(409, 'price_changed', 'Displayed total no longer matches config');
	}

	const voorletters = field(body, 'voorletters', 'Voorletters', 'Voornaam', 'voornaam');
	const achternaam = field(body, 'achternaam', 'Achternaam');
	const email = field(body, 'email', 'E-mailadres');
	const telefoon = field(body, 'telefoon', 'Telefoonnummer');
	const geboortedatum = parseDob(field(body, 'geboortedatum', 'Geboortedatum'));
	const straat = field(body, 'straat', 'Street');
	const huisnummer = field(body, 'huisnummer', 'Huisnummer');
	const toevoeging = field(body, 'toevoeging', 'Aanvulling');
	const postcode = field(body, 'postcode', 'Postcode');
	const plaats = field(body, 'plaats', 'Plaats');

	const required = { voorletters, achternaam, email, telefoon, geboortedatum, straat, huisnummer, postcode, plaats };
	for (const [k, v] of Object.entries(required)) {
		if (!v) throw new LeaseError(400, 'onvolledig', `Missing ${k}`);
	}

	const inkoopprijs = Math.round(unitTotal * 100) / 100;
	const specs = specSheet(resolved);
	const addons = addonLabels(resolved);
	const payload = {
		partner: {
			code: String(opts.partnerCode || ''),
			referentie,
		},
		klant: {
			type: 'particulier',
			email,
			telefoon,
			persoon: { voorletters, achternaam, geboortedatum },
			adres: {
				straat,
				huisnummer,
				...(toevoeging ? { toevoeging } : {}),
				postcode,
				plaats,
			},
		},
		producten: [
			{
				code: productCode(resolved.variantId),
				omschrijving: productOmschrijving(resolved),
				aantal: qty,
				looptijd,
				inkoopprijs,
				korting: null,
				addons,
			},
		],
	};

	const euro = new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(grandTotal);
	const ownerText = [
		`Lease aanvraag ${referentie}`,
		`Looptijd: ${looptijd} maanden`,
		`Aantal: ${qty}`,
		`Totaal: ${euro}`,
		'',
		'Klant',
		`${voorletters} ${achternaam}`.trim(),
		email,
		telefoon,
		`${straat} ${huisnummer}${toevoeging ? ` ${toevoeging}` : ''}`.trim(),
		`${postcode} ${plaats}`.trim(),
		'',
		'Configuratie',
		'',
		specs,
	].join('\n');

	return {
		referentie,
		resolved,
		payload,
		owner: {
			subject: `Lease aanvraag ${referentie}`,
			text: ownerText,
			referentie,
			looptijd,
			totaal: grandTotal,
			aantal: qty,
			specs,
			regels: (resolved.lines || []).map((line) => ({ groep: line.groupLabel, optie: line.label, prijs: Number(line.price) || 0 })),
			replyTo: email,
		},
	};
}

export const BAAS = {
	allowOrigins: ['https://baascycling-nl.webflow.io', 'https://www.baascycling.nl'],

	layouts: {
		collectionId: '6a6717bd35c4e31140060ecf',
		idField: 'collection-id',
		labelField: 'label',
		layoutField: 'layout',
		sectionField: 'section',
		requiredField: 'required',
		multiField: 'multi-select',
		orderField: 'order',
		helpTextField: 'help-text',
		guideField: 'guide',
		guideCol1Field: 'guide----column-1',
		guideCol2Field: 'guide----column-2',
		noteField: 'note',
		linkTextField: 'link-text',
		selectedByDefaultField: 'selected-by-default',
	},

	// Global Structural Collections
	globals: {
		tags: {
			collectionId: '6a66fd40900b66cceecc0bba',
			fields: { label: 'name' },
		},
		modes: {
			collectionId: '6a7c313455e0c9aa2ef34e9c',
			fields: { label: 'name', text: 'specs', slug: 'slug' },
		},
		buildTypes: {
			collectionId: '6a7c320c8f447ab89c9351a3',
		},
		colorCategories: {
			collectionId: '6a830f9819aba0dd3132b88c',
			fields: { label: 'name', spec: 'spec', order: 'order' },
		},
		variants: {
			collectionId: '6a7c320c8f447ab89c9351a3', // Build Types Collection
			field: 'slug',
			labelField: 'name',
			basePriceField: 'price-delta',
			order: ['novel-aero', 'novel-gravel', 'novel-aero-frameset', 'novel-gravel-frameset'],
			labels: {
				'novel-aero': 'Novel Aero',
				'novel-gravel': 'Novel Gravel',
				'novel-aero-frameset': 'Novel Aero frameset',
				'novel-gravel-frameset': 'Novel Gravel frameset',
			},
			fields: {
				tags: 'tags',
				sublabel: 'description',
				innerImage: 'small-image',
				purchaseDescription: 'purchase-description',
				essential: 'essential',
			},
		},
	},

	// Component Option Groups
	groups: {
		'6a7c313455e0c9aa2ef34e9c': {
			id: 'families',
			render: 'layer',
			fields: { label: 'name', sublabel: 'spec', innerImage: 'inner-image' },
		},
		'6a7c320c8f447ab89c9351a3': {
			id: 'buildTypes',
			render: 'layer',
			fields: {
				label: 'name',
				sublabel: 'spec',
				innerImage: 'inner-image',
				image: 'image',
				essential: 'essential',
				family: 'family',
				order: 'order-2',
			},
		},
		'6a4cde7999ba51d305dc92d3': {
			id: 'frame',
			render: 'layer',
			showName: true,
			fields: {
				label: 'name',
				price: 'price-delta',
				availableOn: 'available-on',
				outOfStockOn: 'out-of-stock-on',
				swatch: 'swatch',
				swatch2: 'swatch-2',
				category: 'category',
				sublabel: 'spec',
				innerImage: 'inner-image',
				image: 'image-2',
				fieldName: 'field-name',
			},
		},
		'6a83104f3a5495096f368072': {
			id: 'logo-color',
			render: 'layer',
			fields: {
				label: 'name',
				image: 'image',
				price: 'price-delta',
				availableOn: 'available-on',
				swatch: 'swatch',
				sublabel: 'spec',
				innerImage: 'inner-image',
				order: 'order',
				fieldName: 'field-name',
			},
		},
		'6a4cdf144f28d3e8dc43ffb5': {
			id: 'cockpit',
			render: 'layer',
			fields: {
				label: 'name',
				availableOn: 'available-on',
				outOfStockOn: 'out-of-stock-on',
				sublabel: 'spec',
				innerImage: 'inner-image',
				mandatory: 'mandatory',
				image: 'image',
			},
		},
		'6a4ce0cf290fee5e5475a922': {
			id: 'wheels',
			render: 'layer',
			fields: {
				label: 'name',
				price: 'price-delta',
				image: 'image',
				availableOn: 'available-on-2',
				outOfStockOn: 'out-of-stock-on',
				tags: 'tags',
				sublabel: 'spec',
				innerImage: 'inner-image-2',
				fieldName: 'field-name',
			},
		},
		'6a85716dea21e0b2ce45e07e': {
			id: 'hub-selection',
			render: 'layer',
			fields: {
				label: 'name',
				price: 'price-delta',
				availableOn: 'available-on',
				sublabel: 'spec',
			},
		},
		'6a857228ff9aec26afb0611a': {
			id: 'decal-color',
			render: 'layer',
			fields: {
				label: 'name',
				price: 'price-delta',
				availableOn: 'available-on',
				sublabel: 'spec',
				image: 'image-2',
				fieldName: 'field-name',
			},
		},
		'6a8572b36eeac903383d01b2': {
			id: 'finish',
			render: 'layer',
			fields: {
				label: 'name',
				price: 'price-delta',
				availableOn: 'available-on',
				sublabel: 'spec',
			},
		},
		'6a4ce136ab15366f5f1e27a8': {
			id: 'tyres',
			render: 'layer',
			fields: {
				label: 'name',
				price: 'price-delta',
				image: 'image',
				availableOn: 'available-on',
				outOfStockOn: 'out-of-stock-on',
				tags: 'tags',
				sublabel: 'spec',
				innerImage: 'inner-image',
			},
		},
		'6a96cad21318a121e56d00d2': {
			id: 'tubes',
			render: 'layer',
			fields: {
				label: 'name',
				sublabel: 'spec',
			},
		},
		'6a675593c17bea61cca301f5': {
			id: 'oversized-pulley-wheel',
			render: 'layer',
			fields: {
				label: 'name',
				price: 'price-delta',
				image: 'image',
				availableOn: 'available-on',
				outOfStockOn: 'out-of-stock-on',
				tags: 'tags',
				sublabel: 'spec',
				innerImage: 'inner-image',
			},
		},
		'6a842ab2d0c6ef1c17fc51d8': {
			id: 'frame-sizes',
			render: 'layer',
			fields: {
				label: 'name',
				availableOn: 'available-on',
				outOfStockOn: 'out-of-stock-on',
				sublabel: 'spec',
				innerImage: 'inner-image',
				value1: 'value-1',
				value2: 'value-2',
			},
		},
		'6a4cdff1f7e874b0746dbb2a': {
			id: 'carbon-sizes',
			render: 'layer',
			fields: {
				label: 'name',
				availableOn: 'available-on',
				outOfStockOn: 'out-of-stock-on',
				sublabel: 'spec',
				innerImage: 'inner-image',
				value1: 'value-1',
				value2: 'value-2',
			},
		},
		'6a4ce17513bac66983b1f4d3': {
			id: 'saddles',
			render: 'layer',
			fields: {
				label: 'name',
				price: 'price-delta',
				image: 'image-2',
				availableOn: 'available-on',
				outOfStockOn: 'out-of-stock-on',
				tags: 'tags',
				sublabel: 'spec',
				innerImage: 'inner-image',
				fieldName: 'field-name',
			},
		},
		'6a4ce220406317cfdfbfd3a2': {
			id: 'pedals',
			render: 'layer',
			fields: {
				label: 'name',
				price: 'price',
				availableOn: 'available-on',
				outOfStockOn: 'out-of-stock-on',
				image: 'image',
				tags: 'tags',
				sublabel: 'spec',
				innerImage: 'inner-image',
			},
		},
		'6a4ce03d70625724f31c21e0': {
			id: 'groupsets',
			render: 'layer',
			fields: {
				label: 'name',
				price: 'price-delta',
				availableOn: 'available-on',
				outOfStockOn: 'out-of-stock-on',
				image: 'image',
				image2: 'image-2',
				sublabel: 'spec',
				innerImage: 'inner-image',
				tags: 'tags',
			},
		},
		'6a7457333b00e5a91f90128d': {
			id: 'crank-length',
			render: 'layer',
			fields: {
				label: 'name',
				availableOn: 'available-on',
				outOfStockOn: 'out-of-stock-on',
				tags: 'tags',
				sublabel: 'spec',
				innerImage: 'inner-image',
			},
		},
		'6a844fec7b90af52cb84adde': {
			id: 'configurator-bidonhouder',
			render: 'layer',
			fields: {
				label: 'name',
				availableOn: 'available-on',
				price: 'price',
				outOfStockOn: 'out-of-stock-on',
				tags: 'tags',
				sublabel: 'spec',
				innerImage: 'inner-image',
				image: 'image',
				fieldName: 'field-name',
			},
		},
		'6a4ce260e67e0d5578a9e24a': {
			id: 'add-ons',
			render: 'layer',
			fields: {
				label: 'name',
				price: 'price-delta',
				availableOn: 'available-on',
				outOfStockOn: 'out-of-stock-on',
				image: 'image',
				image2: 'image-2',
				sublabel: 'spec',
				innerImage: 'inner-image',
			},
		},
	},

	preview: {
		type: 'imageStack',
		layers: [
			'groupsets:image2',
			'tyres',
			'wheels',
			'decal-color',
			'frame',
			'logo-color',
			'cockpit',
			'groupsets',
			'saddles',
			'configurator-bidonhouder',
			'pedals',
			'oversized-pulley-wheel',
			'add-ons',
		],
	},

	buildLeaseApplication,
};
