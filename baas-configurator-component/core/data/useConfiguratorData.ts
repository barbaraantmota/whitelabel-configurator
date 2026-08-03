import { useEffect, useMemo, useState } from 'react';
import type { OptionData } from './components/Option';

/**
 * Data layer for the worker-core contract (GET <configUrl>).
 * Matches the deployed hook: fetches configUrl directly, empty-URL guard,
 * makeFormatters factory. Extended for the 4-step customizer:
 *   - selection supports multi-select groups (string[] values)
 *   - useTotal sums single and multi selections
 *   - WorkerGroup gains optional `section` / `multi` (worker passthrough-ready)
 */

/* ---------- Worker contract types ---------- */

export interface WorkerVariant {
	id: string;
	label: string;
	basePrice: number;
	/** Spec line shown under the model name, e.g. "Full Bike • Road cycling". */
	sublabel?: string;
	/** Resolved tag names from the CMS Tags collection. */
	tags?: string[];
	[extra: string]: unknown;
}

export interface WorkerOption {
	id: string;
	label: string;
	price: number;
	swatch?: string;
	default?: boolean;
	image?: string;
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
	tags?: string[];
	[extra: string]: unknown;
}

export type WorkerLayout = 'rows' | 'grid-2' | 'grid-3' | 'max' | 'swatch';

export interface WorkerGroup {
	id: string;
	label: string;
	render: 'layer' | 'part' | 'material' | 'toggle';
	showName: boolean;
	layout: WorkerLayout;
	description: string;
	/** Which step/tab this group belongs to (worker passthrough; falls back to client map). */
	section?: string;
	/** Multi-select (checkbox) group. */
	multi?: boolean;
	options: Record<string, WorkerOption[]>;
}

export interface WorkerConfig {
	variants: WorkerVariant[];
	groups: WorkerGroup[];
	preview: { type: 'imageStack'; layers: string[] } | { type: string };
	models?: WorkerVariant[];
	layers?: string[];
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

export function groupOptionsFor(group: WorkerGroup, variantId: string): OptionData[] {
	return (group.options[variantId] ?? []).map((o) => ({
		id: o.id,
		label: o.label,
		price: o.price,
		color: o.swatch,
		image: o.image || undefined,
		sublabel: sublabelFor(o),
		tags: o.tags,
		helpText: o.helpText,
	}));
}

function sublabelFor(o: WorkerOption): string | undefined {
	if (o.sublabel) return o.sublabel;
	if (o.heightMin && o.heightMax) return `${o.heightMin}–${o.heightMax} cm`;
	return undefined;
}

export function layoutFor(l: WorkerLayout): 'row' | 'grid-2' | 'grid-3' | 'max' {
	if (l === 'grid-2') return 'grid-2';
	if (l === 'grid-3') return 'grid-3';
	if (l === 'max') return 'max';
	return 'row'; // "rows" and legacy "swatch" (the swatch grid has its own list class)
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
		const opts = g.options[variantId] ?? [];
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
		from: (p: number | undefined) => `from ${euro(p)}`,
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
	const opts = group.options[variantId] ?? [];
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
