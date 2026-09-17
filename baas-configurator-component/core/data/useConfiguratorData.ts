import { useEffect, useMemo, useState } from 'react';
import type { OptionData } from './components/Option';
import type { OptionGroupLayout } from './components/OptionGroup';

export type TagItem = string | { label: string; icon?: string };

const FOUNDATION_SLUGS = new Set(['novel-aero', 'novel-gravel', 'novel-aero-frameset', 'novel-gravel-frameset']);

export interface WorkerVariant {
	essential?: boolean;
	image?: string;
	purchaseDescription?: string;
	id: string;
	cmsId?: string;
	slug?: string;
	label: string;
	basePrice: number;
	/** Spec line shown under the model name, e.g. "Full Bike • Road cycling". */
	sublabel?: string;
	/** Resolved tag names from the CMS Tags collection. */
	tags?: TagItem[];
	[extra: string]: unknown;
}

export interface WorkerOption {
	id: string;
	label: string;
	/** CMS PlainText "field-name" — shown in option UI instead of name when set. */
	fieldName?: string;
	price?: number;
	swatch?: string;
	/** Second CMS colour (`swatch-2`) — split-diagonal swatch when set. */
	swatch2?: string;
	default?: boolean;
	image?: string;
	/** Extra overlay (CMS image-2), e.g. groupset parts behind the tyres. */
	image2?: string;
	innerImage?: string;
	glbUrl?: string;
	hex?: string;
	node?: string;
	target?: string;
	heightMin?: string;
	heightMax?: string;
	sublabel?: string;
	/** Webflow item slug — used for pretty share URLs when present. */
	slug?: string;
	/** Guide comparison values (CMS fields value-1 / value-2). */
	value1?: string;
	value2?: string;
	/** Per-option help text (CMS field help-text) — drives the info-dot tooltip. */
	helpText?: string;
	/** CMS "Radio Option" switch: item renders in the exclusive radio-style
	 *  subset of its (multi) group instead of as a checkbox. */
	radio?: boolean;
	/** Resolved tag names from the CMS Tags collection. */
	tags?: TagItem[];
	/** Build Type slugs this option is available on (CMS available-on). */
	availableOnRefs?: string[];
	/** CMS item id — used to match Family references on Essentials. */
	cmsId?: string;
	/** Build Type slug this option configures (Essentials may differ from option id). */
	variantSlug?: string;
	/** Families collection item id (Essentials "family" reference). */
	family?: string;
	/** Families slug (aero / gravel) resolved from the family reference. */
	familySlug?: string;
	/** CMS "Is essential?" switch on Build Types. */
	essential?: boolean;
	/** CMS "Mandatory" switch: selected by default and cannot be unselected. */
	mandatory?: boolean;
	/** Out of stock for the active Build Type (CMS out-of-stock-on). */
	outOfStock?: boolean;
	/** CMS Number field "order" — smallest first. */
	order?: number;
	/** Frame colour → color-categories collection reference. */
	category?: string;
	categoryLabel?: string;
	categorySpec?: string;
	categoryOrder?: number;
	[extra: string]: unknown;
}

export interface WorkerColorCategory {
	id: string;
	slug?: string;
	label: string;
	spec?: string;
	order?: number;
}

export type WorkerLayout = 'rows' | 'grid-2' | 'grid-3' | 'max' | 'swatch';

export interface WorkerGroup {
	required?: boolean;
	id: string;
	label: string;
	render: 'layer' | 'part' | 'material' | 'toggle';
	showName: boolean;
	layout: WorkerLayout;
	description: string;
	section?: string;
	multi?: boolean;
	noDefault?: boolean;
	/** Footer copy from Default Settings "Help text". */
	helpText?: string;
	/** Default Settings "Guide" switch — shows the handleiding link + modal. */
	guide?: boolean;
	guideColumn1?: string;
	guideColumn2?: string;
	/** Default Settings "Note" — small copy under the guide table. */
	note?: string;
	/** Default Settings "Link text" — label for the guide footer link. */
	linkText?: string;
	/** Default Settings "Selected by default" switch — pre-selects the first in-stock option. */
	selectedByDefault?: boolean;
	options: Record<string, WorkerOption[]>;
}

export interface StepOverride {
	layout?: OptionGroupLayout;
	required?: boolean;
}

export interface WorkerConfig {
	modes?: { id: 'essential' | 'signature'; title: string; text: string }[];
	requiredSteps?: { modes?: boolean; models?: boolean };
	variants: WorkerVariant[];
	colorCategories?: WorkerColorCategory[];
	groups: WorkerGroup[];
	preview: { type: 'imageStack'; layers: string[] } | { type: string };
	models?: WorkerVariant[];
	stepOverrides?: {
		modes?: StepOverride;
		models?: StepOverride;
	};
}

/** Selection value: option id (radio) or ids (checkbox). */
export type SelectionValue = string | string[];
export type Selection = Record<string, SelectionValue>;

/* ---------- fetch hook ---------- */

interface State {
	config: WorkerConfig | null;
	loading: boolean;
	error: Error | null;
}

export function useConfiguratorData(configUrl: string): State {
	const [state, setState] = useState<State>({
		config: null,
		loading: true,
		error: null,
	});

	useEffect(() => {
		if (!configUrl) {
			setState({ config: null, loading: false, error: new Error('No config URL') });
			return;
		}
		let cancelled = false;
		fetch(configUrl)
			.then((res) => {
				if (!res.ok) throw new Error(`Worker responded ${res.status}`);
				return res.json() as Promise<WorkerConfig>;
			})
			.then((config) => {
				if (!cancelled) setState({ config, loading: false, error: null });
			})
			.catch((error: Error) => {
				if (!cancelled) setState({ config: null, loading: false, error });
			});
		return () => {
			cancelled = true;
		};
	}, [configUrl]);

	return state;
}

/* ---------- adapters: Worker JSON → component props ---------- */

export function variantsToOptions(variants: WorkerVariant[]): OptionData[] {
	return variants.map((v) => ({
		id: v.id,
		label: v.label,
		sublabel: v.sublabel,
		price: v.basePrice,
		tags: v.tags,
	}));
}

/** Map any CMS id / slug / short alias to the canonical Build Type slug. */
export function variantLookup(config: WorkerConfig | null | undefined): Record<string, string> {
	const map: Record<string, string> = {};
	const register = (key: unknown, canonical: string) => {
		if (key == null || key === '') return;
		map[String(key)] = canonical;
		map[String(key).toLowerCase()] = canonical;
	};
	for (const v of config?.variants || []) {
		const fd = (v as { fieldData?: Record<string, unknown> }).fieldData || {};
		const slug = String(v.slug || fd.slug || v.id);
		register(v.id, slug);
		register(v.slug, slug);
		register(fd.slug, slug);
		register((v as { cmsId?: string }).cmsId, slug);
		if (slug.startsWith('novel-')) register(slug.replace(/^novel-/, ''), slug);
	}
	const buildGroup = config?.groups?.find((g) => g.id === 'buildTypes' || g.id === 'build-types');
	if (buildGroup) {
		const anyOpts = Object.values(buildGroup.options || {}).find((arr) => Array.isArray(arr) && arr.length > 0) || [];
		for (const o of anyOpts) {
			const slug = String(o.slug || o.id);
			register(o.id, slug);
			register(o.slug, slug);
		}
	}
	const essGroup = config?.groups?.find((g) => g.id === 'essentials');
	if (essGroup) {
		const anyOpts = Object.values(essGroup.options || {}).find((arr) => Array.isArray(arr) && arr.length > 0) || [];
		for (const o of anyOpts) {
			const own = String(o.slug || o.id);
			const variantSlug = String(o.variantSlug || '');
			const canonical = variantSlug && !FOUNDATION_SLUGS.has(variantSlug) ? variantSlug : own;
			register(o.id, canonical);
			register(o.slug, canonical);
			register((o as { cmsId?: string }).cmsId, canonical);
		}
	}
	return map;
}

export function canonicalModelId(config: WorkerConfig | null | undefined, raw: string | undefined, fallback = 'novel-aero'): string {
	const lookup = variantLookup(config);
	if (raw && lookup[raw]) return lookup[raw];
	if (raw && lookup[String(raw).toLowerCase()]) return lookup[String(raw).toLowerCase()];
	if (raw) return String(raw);
	if (config?.variants?.[0]) return String(config.variants[0].slug || config.variants[0].id);
	return fallback;
}

export function optionsForModel(group: WorkerGroup, modelId: string, config?: WorkerConfig | null): WorkerOption[] {
	if (!group?.options) return [];
	const pick = (id?: string): WorkerOption[] => {
		if (!id) return [];
		return group.options[id] ?? group.options[String(id).toLowerCase()] ?? [];
	};
	const opts = pick(modelId);
	if (opts.length > 0) return [...opts].sort(compareOptions);
	const picker = group.id === 'families' || group.id === 'essentials' || group.id === 'buildTypes' || group.id === 'build-types';
	if (picker) return anyGroupOptions(group);
	return [];
}

/** Variant-independent groups (families / essentials / build types) share the same option list on every key. */
export function anyGroupOptions(group: WorkerGroup | undefined | null): WorkerOption[] {
	if (!group?.options) return [];
	const opts = Object.values(group.options).find((arr) => Array.isArray(arr) && arr.length > 0) || [];
	return [...opts].sort(compareOptions);
}

/** CMS Order: lowest number first. Empty order falls through to price. */
export function compareOptions(a: { order?: number; price?: number }, b: { order?: number; price?: number }): number {
	const ao = optionSortKey(a.order);
	const bo = optionSortKey(b.order);
	if (ao !== bo) return ao - bo;
	return (Number(a.price) || 0) - (Number(b.price) || 0);
}

function optionSortKey(order: number | undefined): number {
	const n = Number(order);
	if (order == null || !Number.isFinite(n)) return Number.POSITIVE_INFINITY;
	return n;
}

/** Live config can omit Families if that Default Settings row is missing. Synthesize Aero/Gravel from Essentials. */
export function withFamiliesGroup(config: WorkerConfig | null, labels?: { families?: string }): WorkerConfig | null {
	if (!config?.groups) return config;
	if (config.groups.some((g) => g.id === 'families')) return config;

	const essOpts = anyGroupOptions(config.groups.find((g) => g.id === 'essentials'));
	const buildEssentials = anyGroupOptions(config.groups.find((g) => g.id === 'buildTypes' || g.id === 'build-types')).filter(
		(o) => !!o.essential,
	);
	const sourceOpts = essOpts.length > 0 ? essOpts : buildEssentials;
	const seen = new Map<string, WorkerOption>();
	for (const o of sourceOpts) {
		const fromSlug = String(o.familySlug || '').toLowerCase();
		const hay = String(o.label || '').toLowerCase();
		const slug = fromSlug || (hay.includes('gravel') ? 'gravel' : hay.includes('aero') ? 'aero' : '');
		if (!slug || seen.has(slug)) continue;
		seen.set(slug, {
			id: slug,
			slug,
			cmsId: String(o.family || ''),
			label: slug === 'gravel' ? 'Gravel' : slug === 'aero' ? 'Aero' : slug,
			price: 0,
			order: seen.size,
		});
	}
	if (seen.size === 0) {
		seen.set('aero', { id: 'aero', slug: 'aero', label: 'Aero', price: 0, order: 0 });
		seen.set('gravel', { id: 'gravel', slug: 'gravel', label: 'Gravel', price: 0, order: 1 });
	}
	const familyOptions = [...seen.values()];
	const familiesGroup: WorkerGroup = {
		id: 'families',
		label: labels?.families ?? 'Kies uw model',
		description: '',
		section: 'step-1',
		required: true,
		multi: false,
		layout: 'grid-2',
		render: 'layer',
		showName: false,
		options: { _: familyOptions },
	};
	return { ...config, groups: [familiesGroup, ...config.groups] };
}

/** Visible option title: CMS field-name when filled, otherwise name. */
export function optionDisplayName(o: { fieldName?: string; label: string }): string {
	const n = String(o.fieldName || '').trim();
	return n || o.label;
}

export function optionsToData(opts: WorkerOption[]): OptionData[] {
	return opts.map((o) => ({
		id: o.id,
		label: o.label,
		fieldName: o.fieldName,
		price: o.price,
		color: o.swatch,
		color2: o.swatch2 || undefined,
		innerImage: imageUrl(o.innerImage),
		sublabel: sublabelFor(o),
		tags: normalizeTags(o.tags),
		helpText: o.helpText,
		disabled: !!(o.outOfStock || o.disabled),
		mandatory: !!o.mandatory,
		order: o.order,
		category: o.category,
		categoryLabel: o.categoryLabel,
		categorySpec: o.categorySpec,
		categoryOrder: o.categoryOrder,
	}));
}

function normalizeTags(tags: WorkerOption['tags']): OptionData['tags'] {
	if (!Array.isArray(tags) || tags.length === 0) return undefined;
	const out: NonNullable<OptionData['tags']> = [];
	for (const t of tags) {
		if (typeof t === 'string' && t.trim()) out.push(t.trim());
		else if (t && typeof t === 'object' && (t.label || (t as { name?: string }).name)) {
			const label = String(t.label || (t as { name?: string }).name || '').trim();
			if (!label) continue;
			out.push({ label, icon: t.icon ? imageUrl(t.icon) : undefined });
		}
	}
	return out.length ? out : undefined;
}

export function groupOptionsFor(group: WorkerGroup, variantId: string): OptionData[] {
	return optionsToData(optionsForModel(group, variantId));
}

function imageUrl(v: unknown): string | undefined {
	if (!v) return undefined;
	if (typeof v === 'string') return v || undefined;
	if (typeof v === 'object' && v && 'url' in v) {
		const url = (v as { url?: unknown }).url;
		return typeof url === 'string' && url ? url : undefined;
	}
	return undefined;
}

function sublabelFor(o: WorkerOption): string | undefined {
	if (o.sublabel) return o.sublabel;
	if (o.heightMin && o.heightMax) return `${o.heightMin}–${o.heightMax} cm`;
	return undefined;
}

export function layoutFor(l: WorkerLayout | string | undefined): OptionGroupLayout {
	const raw = String(l || '')
		.toLowerCase()
		.trim()
		.replace(/[_]+/g, '-');
	if (raw === 'grid-2' || raw === '2' || raw.includes('2 per') || raw === '2-per-row') return 'grid-2';
	if (raw === 'grid-3' || raw === '3' || raw.includes('3 per') || raw === '3-per-row') return 'grid-3';
	if (raw === 'max' || raw.includes('max')) return 'max';
	return 'row'; // "1 per row" / "rows" / unknown
}
/** @deprecated swatch rendering now derives from option data (o.swatch); kept for compat. */
export function variantFor(l: WorkerLayout): 'swatch' | 'default' {
	return l === 'swatch' ? 'swatch' : 'default';
}

/** Per-group default selection: radio groups get default/first option; multi groups start empty. */
export function defaultSelection(
	groups: WorkerGroup[],
	variantId: string,
	isMulti: (g: WorkerGroup) => boolean = (g) => !!g.multi,
): Selection {
	const sel: Selection = {};
	for (const g of groups) {
		if (isMulti(g)) {
			sel[g.id] = [];
			continue;
		}
		const opts = optionsForModel(g, variantId).filter((o) => !o.outOfStock);
		const def = opts.find((o) => o.default) ?? opts[0];
		if (def) sel[g.id] = def.id;
	}
	return sel;
}

/* ---------- pricing ---------- */

export function makeFormatters(locale = 'nl-NL', currency = 'EUR') {
	const fmt = new Intl.NumberFormat(locale, {
		style: 'currency',
		currency,
		maximumFractionDigits: 0,
	});
	const euro = (p: number | undefined) => fmt.format(Number(p) || 0);
	return {
		euro,
		from: (p: number | undefined) => `vanaf ${euro(p)}`,
		delta: (p: number | undefined) => {
			const n = Number(p) || 0;
			if (n > 0) return `${euro(n)}`;
			if (n < 0) return `− ${euro(Math.abs(n))}`;
			return euro(0);
		},
	};
}

/** Selected option objects of a group for the active variant (handles single + multi). */
export function selectedOptions(group: WorkerGroup, variantId: string, selection: Selection): WorkerOption[] {
	const v = selection[group.id];
	if (v === undefined) return [];
	const ids = Array.isArray(v) ? v : [v];
	const opts = optionsForModel(group, variantId);
	return ids.flatMap((id) => {
		const o = opts.find((x) => x.id === id);
		return o ? [o] : [];
	});
}

/** basePrice of the variant + sum of every selected option delta (single + multi). */
export function useTotal(config: WorkerConfig | null, variantId: string, selection: Selection): number {
	return useMemo(() => {
		if (!config) return 0;
		const base = config.variants.find((v) => v.id === variantId)?.basePrice ?? 0;
		let sum = base;
		for (const g of config.groups) {
			for (const opt of selectedOptions(g, variantId, selection)) {
				sum += Number(opt.price) || 0;
			}
		}
		return sum;
	}, [config, variantId, selection]);
}
