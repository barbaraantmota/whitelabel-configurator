import { useEffect, useMemo, useState } from 'react';
import { WorkerConfig, WorkerGroup, Selection, defaultSelection, selectedOptions, useTotal } from './useConfiguratorData';
import type { SummaryLine } from './components/SummaryTable';

/**
 * useSelection — all configurator state and its derivations.
 * Reusable across clients: everything project-specific arrives via `opts`.
 *
 *   const sel = useSelection(config, { isMulti });
 *   sel.variantId / sel.setVariant / sel.selection
 *   sel.setRadio(gid, id) / sel.setMulti(gid, ids)
 *   sel.total / sel.summaryLines / sel.previewImages
 */

export interface UseSelectionOptions {
	/** Checkbox semantics per group (falls back to worker `multi`). */
	isMulti?: (g: WorkerGroup) => boolean;
	/** Groups that get NO automatic default — the user must actively choose. */
	noDefault?: (g: WorkerGroup) => boolean;
	/** Label for the synthesized model line in the summary. */
	modelLineLabel?: string;
}

export interface SelectionApi {
	variantId: string;
	setVariant: (id: string) => void;
	selection: Selection;
	setRadio: (gid: string, id: string) => void;
	setMulti: (gid: string, ids: string[]) => void;
	/** Remove a radio group's selection entirely (optional groups). */
	clearRadio: (gid: string) => void;
	total: number;
	summaryLines: SummaryLine[];
	previewImages: string[];
}

export function useSelection(config: WorkerConfig | null, opts: UseSelectionOptions = {}): SelectionApi {
	const isMulti = opts.isMulti ?? ((g: WorkerGroup) => !!g.multi);
	const modelLineLabel = opts.modelLineLabel ?? 'Model';

	const [variantId, setVariantId] = useState<string>('');
	const [selection, setSelection] = useState<Selection>({});

	// Initialize model once the config arrives.
	useEffect(() => {
		if (!config || config.variants.length === 0) return;
		setVariantId((v) => v || config.variants[0].id);
	}, [config]);

	// (Re)apply per-group defaults on model change; keep still-valid picks.
	useEffect(() => {
		if (!config || !variantId) return;
		setSelection((prev) => {
			const next = defaultSelection(config.groups, variantId, isMulti);
			for (const g of config.groups) {
				if (opts.noDefault?.(g) && !isMulti(g)) delete next[g.id];
			}
			for (const g of config.groups) {
				const prevVal = prev[g.id];
				if (prevVal === undefined) continue;
				const opts2 = g.options[variantId] ?? [];
				if (Array.isArray(prevVal)) {
					next[g.id] = prevVal.filter((id) => opts2.some((o) => o.id === id));
				} else if (opts2.some((o) => o.id === prevVal)) {
					next[g.id] = prevVal;
				}
			}
			return next;
		});
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [config, variantId]);

	const total = useTotal(config, variantId, selection);

	const summaryLines: SummaryLine[] = useMemo(() => {
		if (!config) return [];
		const model = config.variants.find((v) => v.id === variantId);
		const lines: SummaryLine[] = model ? [{ id: 'model', label: modelLineLabel, value: model.label, price: model.basePrice }] : [];
		for (const g of config.groups) {
			for (const opt of selectedOptions(g, variantId, selection)) {
				lines.push({ id: `${g.id}:${opt.id}`, label: g.label, value: opt.label, price: opt.price });
			}
		}
		return lines;
	}, [config, variantId, selection, modelLineLabel]);

	const previewImages: string[] = useMemo(() => {
		if (!config) return [];
		const layers = 'layers' in config && config.layers ? config.layers : ((config.preview as { layers?: string[] }).layers ?? []);
		return layers.flatMap((groupId) => {
			const g = config.groups.find((x) => x.id === groupId);
			if (!g) return [];
			const opt = selectedOptions(g, variantId, selection)[0];
			return opt?.image ? [opt.image] : [];
		});
	}, [config, variantId, selection]);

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
