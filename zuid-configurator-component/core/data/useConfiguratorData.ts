import { useEffect, useMemo, useState } from 'react';
import type { OptionData } from './components/Option';
import type { OptionGroupLayout } from './components/OptionGroup';

export type TagItem = string | { label: string; icon?: string };

export interface WorkerVariant {
	image?: string;
	purchaseDescription?: string;
	id: string;
	cmsId?: string;
	slug?: string;
	label: string;
	basePrice: number;
	sublabel?: string;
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
	/** CMS Multi-image `gallery` URLs. */
	gallery?: string[];
	image?: string;
	innerImage?: string;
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
	/** Slugs this option is available on (CMS available-on). */
	availableOnRefs?: string[];
	cmsId?: string;
	mandatory?: boolean;
	/** Out of stock for the active base option (CMS out-of-stock-on). */
	outOfStock?: boolean;
	/** CMS Number field "order" — smallest first. */
	order?: number;
	/** Color-categories collection reference. */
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
	/** Webflow collection id — present on CMS-backed groups only. */
	collectionId?: string;
	/** Webflow collection slug — used as the share-URL query key. */
	collectionSlug?: string;
	label: string;
	render: 'layer' | 'part' | 'material' | 'toggle';
	showName: boolean;
	/** Settings `step` option: `step-1` | `step-2` | `step-3`. Empty → Step 1. */
	step?: string;
	section?: string;
	/** Settings `layout` option: Colors / 1–3 per row. Empty → 1 per row. */
	layout?: WorkerLayout;
	description: string;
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
	/** Settings `parent` — collection slug of the parent group. */
	parent?: string;
	/** Option collection has a CMS `gallery` (or `image`) field. */
	hasImageField?: boolean;
	options: Record<string, WorkerOption[]>;
}

export interface StepOverride {
	layout?: OptionGroupLayout;
	required?: boolean;
}

export interface WorkerConfig {
	variants: WorkerVariant[];
	/** CMS collection slug used as the base picker. */
	baseGroupId?: string;
	colorCategories?: WorkerColorCategory[];
	groups: WorkerGroup[];
	/** Tabs from unique Settings `step` values, in step order. */
	sections?: { id: string; label: string }[];
	/** False when Settings has no `step` Option field — hide `.cfg-page__tabs`. */
	hasStepField?: boolean;
	/** UI strings from the Webflow Copy collection. */
	copy?: Partial<Record<'nl' | 'en', Record<string, string>>>;
	preview: { type: string; mode?: 'stack' | 'scroll'; layers?: string[] };
}

/** Selection value: option id (radio) or ids (checkbox). */
export type SelectionValue = string | string[];
export type Selection = Record<string, SelectionValue>;

/* ---------- fetch hook ---------- */

export interface ConfiguratorDataState {
	config: WorkerConfig | null;
	loading: boolean;
	error: Error | null;
}

export function useConfiguratorData(configUrl: string): ConfiguratorDataState {
	const [state, setState] = useState<ConfiguratorDataState>({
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
				const payload = config as WorkerConfig & { error?: string };
				if (payload?.error || !Array.isArray(payload?.groups)) {
					throw new Error(payload?.error || 'Invalid configurator payload');
				}
				if (!cancelled) setState({ config: payload, loading: false, error: null });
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
		sublabel: stripHtml(v.sublabel),
		price: v.basePrice,
		tags: v.tags,
	}));
}

export function optionKey(o: { id: string; slug?: unknown }): string {
	return typeof o.slug === 'string' && o.slug ? o.slug : o.id;
}

export function isBaseGroup(config: WorkerConfig | null | undefined, group: WorkerGroup | undefined): boolean {
	if (!config || !group) return false;
	const id = config.baseGroupId;
	if (id) return group.id === id || group.collectionSlug === id;
	return config.groups[0]?.id === group.id;
}

/** Map CMS id / slug to the canonical variant slug. */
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
	}
	const base = (config?.groups || []).find((g) => isBaseGroup(config, g));
	if (base) {
		for (const o of anyGroupOptions(base)) {
			const slug = optionKey(o);
			register(o.id, slug);
			register(o.slug, slug);
			register(o.cmsId, slug);
		}
	}
	return map;
}

export function canonicalModelId(config: WorkerConfig | null | undefined, raw: string | undefined, fallback = ''): string {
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
	const canon = canonicalModelId(config, modelId);
	if (canon && canon !== modelId) {
		const keyed = pick(canon);
		if (keyed.length > 0) return [...keyed].sort(compareOptions);
	}
	if (isBaseGroup(config, group)) return anyGroupOptions(group);
	return [];
}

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

/** Visible option title: CMS field-name when filled, otherwise name. */
export function optionDisplayName(o: { fieldName?: string; label: string }): string {
	const n = String(o.fieldName || '').trim();
	return n || o.label;
}

export function optionsToData(opts: WorkerOption[]): OptionData[] {
	return opts.map((o) => ({
		id: optionKey(o),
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

function stripHtml(value: unknown, keepBreaks = false): string | undefined {
	if (value == null || value === '') return undefined;
	let s = '';
	if (typeof value === 'string') s = value;
	else if (typeof value === 'object') {
		const obj = value as { text?: unknown; html?: unknown };
		if (typeof obj.text === 'string' && obj.text) s = obj.text;
		else if (typeof obj.html === 'string') s = obj.html;
		else return undefined;
	} else s = String(value);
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
		s = s.trim();
		return s || undefined;
	}
	s = s.replace(/\s+/g, ' ').trim();
	return s || undefined;
}

function sublabelFor(o: WorkerOption): string | undefined {
	return stripHtml(o.sublabel, true);
}

export function layoutFor(l: WorkerLayout | string | undefined): OptionGroupLayout {
	const raw = String(l || '')
		.toLowerCase()
		.trim()
		.replace(/[_]+/g, '-');
	if (raw === 'swatch' || raw.includes('color') || raw.includes('colour')) return 'max';
	if (raw === 'grid-2' || raw === '2' || raw.includes('2 per') || raw === '2-per-row') return 'grid-2';
	if (raw === 'grid-3' || raw === '3' || raw.includes('3 per') || raw === '3-per-row') return 'grid-3';
	if (raw === 'max' || raw.includes('max')) return 'max';
	return 'row'; // "1 per row" / "rows" / unknown
}

export function isSwatchLayout(l: WorkerLayout | string | undefined): boolean {
	const raw = String(l || '')
		.toLowerCase()
		.trim();
	return raw === 'swatch' || raw.includes('color') || raw.includes('colour');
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
		if (def) sel[g.id] = optionKey(def);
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
	const v = selection[group.id] ?? (group.collectionSlug ? selection[group.collectionSlug] : undefined);
	if (v === undefined) return [];
	const ids = Array.isArray(v) ? v : [v];
	const opts = optionsForModel(group, variantId);
	const pool = opts.length ? opts : anyGroupOptions(group);
	return ids.flatMap((id) => {
		const o = pool.find((x) => x.id === id || optionKey(x) === id);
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
