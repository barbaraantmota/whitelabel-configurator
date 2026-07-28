import { useEffect, useRef } from 'react';
import type { WorkerConfig, WorkerGroup, Selection } from './useConfiguratorData';
import type { SelectionApi } from './useSelection';

/**
 * Share-URL layer: the whole configuration lives in query params —
 *   ?m=<variantId>&<groupId>=<optionSlug|id>[,<slug|id>...]
 *
 * Options are addressed by their `slug` when the worker provides one
 * (pretty URLs, per the design mock), falling back to the Webflow item id.
 */

const optKey = (o: { id: string; slug?: unknown }): string => (typeof o.slug === 'string' && o.slug ? o.slug : o.id);

const findOpt = (g: WorkerGroup, variantId: string, key: string) =>
	(g.options[variantId] ?? []).find((o) => optKey(o) === key || o.id === key);

export function buildShareUrl(config: WorkerConfig, variantId: string, selection: Selection, baseUrl?: string): string {
	const base = baseUrl ?? (typeof window !== 'undefined' ? window.location.origin + window.location.pathname : '');
	const p = new URLSearchParams();
	p.set('m', variantId);
	for (const g of config.groups) {
		const v = selection[g.id];
		if (v === undefined) continue;
		const ids = Array.isArray(v) ? v : [v];
		const keys = ids
			.map((id) => {
				const o = (g.options[variantId] ?? []).find((x) => x.id === id);
				return o ? optKey(o) : null;
			})
			.filter(Boolean) as string[];
		if (keys.length) p.set(g.id, keys.join(','));
	}
	return `${base}?${p.toString()}`;
}

export function parseShareParams(config: WorkerConfig, search: string): { variantId?: string; selection: Selection } {
	const p = new URLSearchParams(search);
	const m = p.get('m');
	const variantId = m && config.variants.some((v) => v.id === m) ? m : undefined;
	const vid = variantId ?? config.variants[0]?.id;
	const selection: Selection = {};
	if (!vid) return { variantId, selection };
	for (const g of config.groups) {
		const raw = p.get(g.id);
		if (!raw) continue;
		const found = raw
			.split(',')
			.map((key) => findOpt(g, vid, key))
			.filter(Boolean)
			.map((o) => (o as { id: string }).id);
		if (found.length === 0) continue;
		selection[g.id] = g.multi ? found : found[0];
	}
	return { variantId, selection };
}

/**
 * useShareUrlSync — hydrate selection from the URL once when the config
 * arrives, then keep the URL in sync (replaceState) as the selection changes.
 * Returns the current share URL.
 */
export function useShareUrlSync(config: WorkerConfig | null, sel: SelectionApi, isMulti?: (g: WorkerGroup) => boolean): string {
	const hydrated = useRef(false);

	// 1) hydrate once
	useEffect(() => {
		if (!config || hydrated.current || typeof window === 'undefined') return;
		hydrated.current = true;
		const { variantId, selection } = parseShareParams(config, window.location.search);
		if (variantId) sel.setVariant(variantId);
		// apply after the defaults effect by deferring a tick
		const t = setTimeout(() => {
			for (const g of config.groups) {
				const v = selection[g.id];
				if (v === undefined) continue;
				const multi = isMulti ? isMulti(g) : !!g.multi;
				if (multi) sel.setMulti(g.id, Array.isArray(v) ? v : [v]);
				else if (!Array.isArray(v)) sel.setRadio(g.id, v);
			}
		}, 0);
		return () => clearTimeout(t);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [config]);

	// 2) write back
	const url =
		config && sel.variantId
			? buildShareUrl(config, sel.variantId, sel.selection)
			: typeof window !== 'undefined'
				? window.location.href
				: '';

	useEffect(() => {
		if (!config || !sel.variantId || typeof window === 'undefined') return;
		if (!hydrated.current) return;
		window.history.replaceState(null, '', url);
	}, [config, sel.variantId, url]);

	return url;
}
