import { useEffect, useMemo, useState } from 'react';
import {
	WorkerConfig,
	WorkerGroup,
	WorkerOption,
	Selection,
	canonicalModelId,
	optionsForModel,
	anyGroupOptions,
	optionDisplayName,
	optionKey,
	isBaseGroup,
} from './useConfiguratorData';
import { parseShareParams, baseGroupOf } from './shareUrl';
import type { SummaryLine } from './components/SummaryTable';

export interface UseSelectionOptions {
	isMulti?: (g: WorkerGroup) => boolean;
	noDefault?: (g: WorkerGroup) => boolean;
	labels?: { fallbackModel?: string };
	previewLayers?: readonly string[];
}

export interface SelectionApi {
	variantId: string;
	setVariant: (id: string) => void;
	selection: Selection;
	setRadio: (gid: string, id: string) => void;
	setMulti: (gid: string, ids: string[]) => void;
	clearRadio: (gid: string) => void;
	total: number;
	summaryLines: SummaryLine[];
	previewImages: string[];
}

function optionPreviewUrl(o: { image?: unknown; gallery?: unknown } | undefined): string | undefined {
	if (!o) return undefined;
	if (Array.isArray(o.gallery) && typeof o.gallery[0] === 'string' && o.gallery[0]) return o.gallery[0];
	const raw = o.image;
	if (!raw) return undefined;
	if (typeof raw === 'string') return raw || undefined;
	if (typeof raw === 'object' && 'url' in raw) {
		const url = (raw as { url?: unknown }).url;
		return typeof url === 'string' && url ? url : undefined;
	}
	return undefined;
}

function findSelectedOption(opts: WorkerOption[], id: string): WorkerOption | undefined {
	return opts.find((o) => o.id === id || o.slug === id);
}

function optionSlug(o: WorkerOption | undefined, fallback: string): string {
	return o ? optionKey(o) : fallback;
}

function asList(v: Selection[string] | undefined): string[] {
	if (v == null || v === '') return [];
	return Array.isArray(v) ? v.map(String) : [String(v)];
}

function sameSelection(a: Selection, b: Selection): boolean {
	const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
	for (const key of keys) {
		if (JSON.stringify(a[key] ?? null) !== JSON.stringify(b[key] ?? null)) return false;
	}
	return true;
}

function normalizeSelection(config: WorkerConfig, sel: Selection): Selection {
	const out: Selection = {};
	for (const g of config.groups || []) {
		const list = asList(sel[g.id] ?? (g.collectionSlug ? sel[g.collectionSlug] : undefined));
		if (!list.length) continue;
		out[g.id] = g.multi ? list : list[0];
	}
	return out;
}

export function useSelection(config: WorkerConfig | null, opts: UseSelectionOptions = {}): SelectionApi {
	const fallbackModel = opts.labels?.fallbackModel ?? 'Product';
	const [variantId, setVariantId] = useState<string>('');
	const [selection, setSelection] = useState<Selection>({});

	useEffect(() => {
		if (!config?.groups?.length) return;
		const search = typeof window !== 'undefined' ? window.location.search : '';
		const parsed = parseShareParams(config, search);
		const nextVariant = parsed.variantId || canonicalModelId(config, undefined);
		setVariantId((v) => v || nextVariant || '');
		setSelection((prev) => {
			if (Object.keys(prev).length > 0) return prev;
			const incoming = normalizeSelection(config, parsed.selection);
			return Object.keys(incoming).length ? incoming : prev;
		});
	}, [config]);

	useEffect(() => {
		if (!config?.groups?.length) return;
		const base = baseGroupOf(config);
		if (!base) return;
		const picked = asList(selection[base.id])[0];
		if (!picked) return;
		const opt = findSelectedOption(anyGroupOptions(base), picked);
		const canon = canonicalModelId(config, optionSlug(opt, picked), picked);
		setVariantId((v) => (canon && canon !== v ? canon : v));
	}, [config, selection]);

	useEffect(() => {
		if (!config?.groups?.length || !variantId) return;

		setSelection((prev) => {
			const next: Selection = { ...prev };
			let changed = false;
			const base = baseGroupOf(config);

			for (const g of config.groups) {
				const multi = !!g.multi;
				const pool = isBaseGroup(config, g) ? anyGroupOptions(g) : optionsForModel(g, variantId, config);
				const selectable = pool.filter((o) => !o.outOfStock);
				const matches = (id: string) => selectable.some((o) => o.id === id || optionKey(o) === id);

				const kept = asList(next[g.id]).filter(matches);
				const previous = asList(next[g.id]);
				if (kept.length !== previous.length) {
					if (!kept.length) delete next[g.id];
					else next[g.id] = multi ? kept : kept[0];
					changed = true;
				} else if (multi && previous.length && !Array.isArray(next[g.id])) {
					next[g.id] = kept;
					changed = true;
				} else if (!multi && Array.isArray(next[g.id])) {
					next[g.id] = kept[0];
					changed = true;
				}

				const mandatoryIds = selectable.filter((o) => o.mandatory).map((o) => optionKey(o));
				if (mandatoryIds.length > 0) {
					if (multi) {
						const merged = [...new Set([...asList(next[g.id]), ...mandatoryIds])];
						if (JSON.stringify(asList(next[g.id])) !== JSON.stringify(merged)) {
							next[g.id] = merged;
							changed = true;
						}
					} else if (next[g.id] !== mandatoryIds[0]) {
						next[g.id] = mandatoryIds[0];
						changed = true;
					}
				}

				const empty = asList(next[g.id]).length === 0;
				const forceSingle = !!(g.required && selectable.length === 1);
				const pickFirst = !!(g.selectedByDefault && selectable.length > 0);
				const pickBase = !!(base && g.id === base.id && empty && selectable.length > 0);
				if ((forceSingle || pickFirst || pickBase) && (empty || forceSingle) && mandatoryIds.length === 0 && selectable[0]) {
					const firstId = optionKey(selectable[0]);
					const nextVal = multi ? [firstId] : firstId;
					if (JSON.stringify(asList(next[g.id])) !== JSON.stringify(asList(nextVal))) {
						next[g.id] = nextVal;
						changed = true;
					}
				}
			}

			return changed && !sameSelection(next, prev) ? next : prev;
		});
	}, [config, variantId]);

	const summaryLines: SummaryLine[] = useMemo(() => {
		if (!config) return [];
		const lines: SummaryLine[] = [];

		for (const g of config.groups) {
			const selectedOptionId = selection[g.id];
			if (!selectedOptionId) continue;
			const pool = isBaseGroup(config, g) ? anyGroupOptions(g) : optionsForModel(g, variantId, config);
			const selectedOpts = pool.filter((o) => {
				if (Array.isArray(selectedOptionId)) {
					return selectedOptionId.includes(String(o.id)) || selectedOptionId.includes(String(o.slug || ''));
				}
				return String(o.id) === String(selectedOptionId) || String(o.slug || '') === String(selectedOptionId);
			});
			for (const opt of selectedOpts) {
				const isBase = isBaseGroup(config, g);
				lines.push({
					id: `${g.id}:${optionKey(opt)}`,
					label: String(g.label || g.id),
					value: String(opt.label || fallbackModel),
					displayValue: optionDisplayName(opt),
					price: Number(opt.price || (isBase ? (config.variants.find((v) => v.id === opt.slug || v.slug === opt.slug)?.basePrice ?? 0) : 0) || 0),
					groupId: g.id,
					optionId: optionKey(opt),
					multi: !!g.multi,
					locked: !!opt.mandatory,
				});
			}
		}

		return lines;
	}, [config, variantId, selection, fallbackModel]);

	const total = useMemo(() => summaryLines.reduce((sum, line) => sum + (Number(line.price) || 0), 0), [summaryLines]);

	const previewImages: string[] = useMemo(() => {
		if (!config?.groups) return [];
		const fromPreview = (config.preview as { layers?: string[] })?.layers;
		const layers = (opts.previewLayers ?? fromPreview ?? config.groups.map((g) => g.id)) as string[];

		return layers.flatMap((groupId: string) => {
			const g = config.groups.find((x) => x.id === groupId || x.collectionSlug === groupId);
			if (!g) return [];
			const pool = isBaseGroup(config, g) ? anyGroupOptions(g) : optionsForModel(g, variantId, config);
			const selectedId = selection[g.id];
			const ids = Array.isArray(selectedId) ? selectedId : selectedId ? [String(selectedId)] : [];
			if (ids.length === 0) return [];
			return ids.flatMap((id) => {
				const selectedOpt = findSelectedOption(pool, id) || findSelectedOption(anyGroupOptions(g), id);
				const url = optionPreviewUrl(selectedOpt);
				return url ? [url] : [];
			});
		});
	}, [config, variantId, selection, opts.previewLayers]);

	return {
		variantId,
		setVariant: setVariantId,
		selection,
		setRadio: (gid, id) => setSelection((s) => ({ ...s, [gid]: id })),
		setMulti: (gid, ids) => setSelection((s) => ({ ...s, [gid]: ids })),
		clearRadio: (gid) =>
			setSelection((s) => {
				const next = { ...s };
				delete next[gid];
				return next;
			}),
		total,
		summaryLines,
		previewImages,
	};
}
