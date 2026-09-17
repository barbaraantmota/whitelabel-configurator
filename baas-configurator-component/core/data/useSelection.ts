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
} from './useConfiguratorData';
import { parseShareParams, modeFromSearch } from './shareUrl';
import { parentOf, PARENT_OPTION_FILTER, FALLBACK_FIRST_OPTION } from '../../customizer.config';
import type { SummaryLine } from './components/SummaryTable';

export interface UseSelectionOptions {
	/** Checkbox semantics per group (falls back to worker `multi`). */
	isMulti?: (g: WorkerGroup) => boolean;
	/** Groups that get NO automatic default — the user must actively choose. */
	noDefault?: (g: WorkerGroup) => boolean;
	/** Label for the synthesized model line in the summary. */
	modelLineLabel?: string;
	labels?: {
		fallbackModel?: string;
		modelEssential?: string;
		modelFoundation?: string;
	};
	/** Preview stack order, back → front. Falls back to worker `preview.layers`. */
	previewLayers?: readonly string[];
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

function optionPreviewUrl(o: { image?: unknown; image2?: unknown } | undefined, field: 'image' | 'image2' = 'image'): string | undefined {
	if (!o) return undefined;
	const raw = field === 'image2' ? o.image2 : o.image;
	if (!raw) return undefined;
	if (typeof raw === 'string') return raw || undefined;
	if (typeof raw === 'object' && 'url' in raw) {
		const url = (raw as { url?: unknown }).url;
		return typeof url === 'string' && url ? url : undefined;
	}
	return undefined;
}

function parsePreviewLayer(layer: string): { groupId: string; imageField: 'image' | 'image2' } {
	if (layer.endsWith(':image2')) return { groupId: layer.slice(0, -':image2'.length), imageField: 'image2' };
	return { groupId: layer, imageField: 'image' };
}

function findSelectedOption(opts: WorkerOption[], id: string): WorkerOption | undefined {
	return opts.find((o) => o.id === id || o.slug === id);
}

export function useSelection(config: WorkerConfig | null, opts: UseSelectionOptions = {}): SelectionApi {
	const fallbackModel = opts.labels?.fallbackModel ?? opts.modelLineLabel ?? 'BAAS Bike';
	const modelEssential = opts.labels?.modelEssential ?? 'Kies je essential';
	const modelFoundation = opts.labels?.modelFoundation ?? 'Kies je foundation';

	const [variantId, setVariantId] = useState<string>('');
	const [selection, setSelection] = useState<Selection>({});

	// 1. Initialize model + URL selection once the config arrives.
	useEffect(() => {
		if (!config || config.variants.length === 0) return;
		const search = typeof window !== 'undefined' ? window.location.search : '';
		const parsed = parseShareParams(config, search);
		const isEssentials = modeFromSearch(search) === 'essentials';
		setVariantId((v) => {
			if (isEssentials) return parsed.variantId || '';
			if (v) return v;
			return parsed.variantId || canonicalModelId(config, undefined);
		});
		setSelection((prev) => {
			if (isEssentials) return { ...parsed.selection };
			if (Object.keys(prev).length === 0) {
				return Object.keys(parsed.selection).length ? parsed.selection : prev;
			}
			const next = { ...prev };
			if (parsed.selection.buildTypes && !next.buildTypes && !next['build-types']) {
				next.buildTypes = parsed.selection.buildTypes;
			}
			if (parsed.selection.families && !next.families) next.families = parsed.selection.families;
			return next;
		});
	}, [config]);

	useEffect(() => {
		if (!config || !variantId) return;
		const selectedBuild = selection['essentials'] || selection['buildTypes'] || selection['build-types'];
		if (!selectedBuild) return;
		const next = canonicalModelId(config, String(selectedBuild), variantId);
		if (next && next !== variantId) setVariantId(next);
	}, [config, selection['essentials'], selection['buildTypes'], selection['build-types']]);

	const isMultiFn = opts.isMulti ?? ((g: WorkerGroup) => !!g.multi);

	useEffect(() => {
		if (!config || !variantId) return;
		const activeBuild = canonicalModelId(
			config,
			String(selection['essentials'] || selection['buildTypes'] || selection['build-types'] || variantId),
			variantId,
		);

		setSelection((prev) => {
			const next = { ...prev };
			let changed = false;

			const groups = [...config.groups].sort((a, b) => {
				const aChild = !!parentOf(a);
				const bChild = !!parentOf(b);
				if (aChild === bChild) return 0;
				return aChild ? 1 : -1;
			});

			for (const g of groups) {
				if (g.id === 'families' || g.id === 'buildTypes' || g.id === 'build-types' || g.id === 'essentials') continue;

				const validForBuild = optionsForModel(g, activeBuild, config);
				const selectedId = next[g.id];
				const multi = isMultiFn(g);
				let selectable = validForBuild.filter((o) => !o.outOfStock);

				if (PARENT_OPTION_FILTER.includes(g.id)) {
					const parentId = parentOf(g);
					const parentSel = parentId ? next[parentId] : undefined;
					const parentOptionId = String(Array.isArray(parentSel) ? parentSel[0] : parentSel || '');
					if (!parentOptionId) {
						if (selectedId) {
							delete next[g.id];
							changed = true;
						}
						continue;
					}
					const pool = anyGroupOptions(g).filter((o) => !o.outOfStock);
					selectable = pool.filter(
						(o) => Array.isArray(o.availableOnRefs) && o.availableOnRefs.some((ref) => String(ref) === parentOptionId),
					);
				}

				if (Array.isArray(selectedId)) {
					const stillValid = selectedId.filter((id) => selectable.some((opt) => opt.id === id));
					if (stillValid.length !== selectedId.length) {
						if (stillValid.length === 0) delete next[g.id];
						else next[g.id] = stillValid;
						changed = true;
					}
				} else if (selectedId) {
					if (!selectable.some((o) => o.id === selectedId)) {
						delete next[g.id];
						changed = true;
					}
				}

				const mandatoryIds = selectable.filter((o) => o.mandatory).map((o) => o.id);
				if (mandatoryIds.length > 0) {
					if (multi) {
						const curArr = Array.isArray(next[g.id]) ? [...(next[g.id] as string[])] : next[g.id] ? [String(next[g.id])] : [];
						const merged = [...new Set([...curArr, ...mandatoryIds])];
						const same = curArr.length === merged.length && curArr.every((id) => merged.includes(id));
						if (!same) {
							next[g.id] = merged;
							changed = true;
						}
					} else if (next[g.id] !== mandatoryIds[0]) {
						next[g.id] = mandatoryIds[0];
						changed = true;
					}
				}

				const cur = next[g.id];
				const empty = cur == null || (Array.isArray(cur) && cur.length === 0);
				const forceSingle = !!(g.required && selectable.length === 1);
				const pickFirst = !!(g.selectedByDefault && selectable.length > 0);
				const alwaysFirst = FALLBACK_FIRST_OPTION.includes(g.id) && selectable.length > 0;
				if ((forceSingle || pickFirst || alwaysFirst) && (empty || forceSingle) && mandatoryIds.length === 0) {
					const firstId = selectable[0].id;
					const nextVal = multi ? [firstId] : firstId;
					if (JSON.stringify(cur) !== JSON.stringify(nextVal)) {
						next[g.id] = nextVal;
						changed = true;
					}
				}
			}

			return changed ? next : prev;
		});
	}, [
		config,
		variantId,
		selection['essentials'],
		selection['buildTypes'],
		selection['build-types'],
		selection['frame'],
		selection['wheels'],
		selection['logo-color'],
	]);

	const summaryLines: SummaryLine[] = useMemo(() => {
		if (!config) return [];

		const hasModelPick = !!(selection['essentials'] || selection['buildTypes'] || selection['build-types']);
		if (!hasModelPick) return [];

		const selectedBuildId = canonicalModelId(
			config,
			String(selection['essentials'] || selection['buildTypes'] || selection['build-types'] || variantId),
			variantId || 'novel-aero',
		);

		const essGroup = config.groups.find((g) => g.id === 'essentials');
		const essOpts = essGroup ? optionsForModel(essGroup, selectedBuildId || Object.keys(essGroup.options || {})[0] || '', config) : [];
		const selectedEssId = String(selection['essentials'] || '');
		const essItem = selectedEssId ? essOpts.find((o) => o.id === selectedEssId || o.slug === selectedEssId) : undefined;

		const buildGroup = config.groups.find((g) => g.id === 'buildTypes' || g.id === 'build-types');
		const buildOpts = buildGroup ? optionsForModel(buildGroup, selectedBuildId, config) : [];
		const activeBuildItem =
			essItem ||
			buildOpts.find((o) => o.id === selectedBuildId || o.slug === selectedBuildId) ||
			config.variants.find((v) => v.id === selectedBuildId || v.slug === selectedBuildId);

		const basePrice = Number(activeBuildItem?.price || (activeBuildItem as { basePrice?: number })?.basePrice || 0);
		const labelName = String(activeBuildItem?.label || (activeBuildItem as { name?: string })?.name || fallbackModel);

		const isEssentialPick = !!(essItem || (activeBuildItem as { essential?: boolean })?.essential);
		const modelOptionId = String(
			essItem?.id ||
				essItem?.slug ||
				(activeBuildItem as { id?: string })?.id ||
				(activeBuildItem as { slug?: string })?.slug ||
				selectedBuildId,
		);
		const lines: SummaryLine[] = [
			{
				id: 'model-base',
				label: isEssentialPick ? modelEssential : modelFoundation,
				value: labelName,
				displayValue: labelName,
				price: basePrice,
				groupId: essItem ? 'essentials' : 'buildTypes',
				optionId: modelOptionId,
			},
		];

		for (const g of config.groups) {
			if (g.id === 'buildTypes' || g.id === 'build-types' || g.id === 'families' || g.id === 'essentials') continue;

			const seen = new Set<string>();
			const pool = [...optionsForModel(g, selectedBuildId, config), ...anyGroupOptions(g)].filter((o) => {
				if (!o?.id || seen.has(o.id)) return false;
				seen.add(o.id);
				return true;
			});
			const selectedOptionId = selection[g.id];
			if (!selectedOptionId) continue;

			const selectedOpts = pool.filter((o) => {
				if (Array.isArray(selectedOptionId)) {
					return selectedOptionId.includes(String(o.id)) || selectedOptionId.includes(String(o.slug || ''));
				}
				return String(o.id) === String(selectedOptionId) || String(o.slug || '') === String(selectedOptionId);
			});

			for (const opt of selectedOpts) {
				lines.push({
					id: `${g.id}:${opt.id}`,
					label: String(g.label || g.id),
					value: String(opt.label || ''),
					displayValue: optionDisplayName(opt),
					price: Number(opt.price || 0),
					groupId: g.id,
					optionId: String(opt.id),
					multi: !!g.multi,
					locked: !!opt.mandatory,
				});
			}
		}

		return lines;
	}, [config, variantId, selection, fallbackModel, modelEssential, modelFoundation]);

	const total = useMemo(() => {
		return summaryLines.reduce((sum, line) => sum + (Number(line.price) || 0), 0);
	}, [summaryLines]);

	const previewImages: string[] = useMemo(() => {
		if (!config || !config.groups) return [];

		const rawLayers =
			opts.previewLayers ??
			('layers' in config && config.layers ? config.layers : ((config.preview as { layers?: string[] })?.layers ?? ['frame']));
		const layers = (Array.isArray(rawLayers) ? rawLayers : ['frame']) as string[];

		return layers.flatMap((layer: string) => {
			const { groupId, imageField } = parsePreviewLayer(layer);
			const g = config.groups.find((x) => x.id === groupId);
			if (!g) return [];

			const optsForBuild = optionsForModel(g, variantId, config);
			const selectedId = selection[groupId];
			const ids = Array.isArray(selectedId) ? selectedId : selectedId ? [String(selectedId)] : [];
			if (ids.length === 0) {
				if (groupId === 'frame' && imageField === 'image') {
					const url = optionPreviewUrl(optsForBuild[0], imageField);
					return url ? [url] : [];
				}
				return [];
			}

			return ids.flatMap((id) => {
				const selectedOpt =
					findSelectedOption(optsForBuild, id) || findSelectedOption(anyGroupOptions(g), id);
				const url = optionPreviewUrl(selectedOpt, imageField);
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
