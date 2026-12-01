import { useEffect, useState } from 'react';
import type { WorkerConfig, WorkerGroup, Selection } from './useConfiguratorData';
import { anyGroupOptions, optionsForModel } from './useConfiguratorData';

const optKey = (o: { id: string; slug?: unknown }): string => (typeof o.slug === 'string' && o.slug ? o.slug : o.id);

function findOption(g: WorkerGroup | undefined, variantId: string, key: string, config?: WorkerConfig | null) {
	if (!g) return undefined;
	const raw = String(key);
	const match = (o: { id: string; slug?: unknown; cmsId?: string }) =>
		o.id === raw || o.slug === raw || String(o.cmsId || '') === raw;
	return optionsForModel(g, variantId, config).find(match) || anyGroupOptions(g).find(match);
}

function optionUrlKey(
	config: WorkerConfig | null | undefined,
	groupId: string,
	variantId: string,
	raw: string,
): string {
	const g = config?.groups.find((x) => x.id === groupId || x.collectionSlug === groupId);
	const o = findOption(g, variantId, raw, config);
	return o ? optKey(o) : raw;
}

export function parseConfiguratorSearch(search: string): URLSearchParams {
	const q = String(search || '').split('#')[0];
	const raw = q.startsWith('?') ? q.slice(1) : q;
	return new URLSearchParams(raw.replace(/\?/g, '&'));
}

export function parseQty(raw: unknown): number {
	const n = Number(raw);
	if (!Number.isFinite(n) || n < 1) return 1;
	return Math.min(5, Math.round(n));
}

export function collectionParamName(g: WorkerGroup): string {
	return String(g.collectionSlug || g.id);
}

/** Settings-backed option groups (have a Webflow collection id). */
export function cmsGroups(config: WorkerConfig): WorkerGroup[] {
	return (config.groups || []).filter((g) => !!g.collectionId);
}

/** Collection used as the base picker (no available-on, or `baseGroupId`). */
export function baseGroupOf(config: WorkerConfig): WorkerGroup | undefined {
	const groups = cmsGroups(config);
	const hinted = config.baseGroupId;
	if (hinted) {
		const hit = groups.find((g) => g.id === hinted || collectionParamName(g) === hinted);
		if (hit) return hit;
	}
	const keys = new Set(
		(config.variants || []).flatMap((v) => [v.id, v.slug, v.cmsId].filter(Boolean).map(String)),
	);
	return groups.find((g) =>
		anyGroupOptions(g).some((o) => keys.has(String(o.slug || '')) || keys.has(o.id) || keys.has(String(o.cmsId || ''))),
	);
}

function paramKeys(p: URLSearchParams, g: WorkerGroup): string[] {
	const names = [...new Set([collectionParamName(g), g.id].filter(Boolean))];
	const repeated = names.flatMap((name) =>
		p.getAll(name).flatMap((v) => String(v).split(',').map((s) => s.trim()).filter(Boolean)),
	);
	if (g.multi) return repeated;
	if (repeated.length) return [repeated[0]];
	return [];
}

function selectionValue(g: WorkerGroup, selection: Selection): string | string[] | undefined {
	const v = selection[g.id] ?? selection[collectionParamName(g)];
	if (v !== undefined && v !== '') return v;
	return undefined;
}

export function buildShareUrl(
	config: WorkerConfig,
	variantId: string,
	selection: Selection,
	baseUrl?: string,
	extras?: { qty?: number },
): string {
	const base = baseUrl ?? (typeof window !== 'undefined' ? window.location.origin + window.location.pathname : '');
	const p = new URLSearchParams();
	const baseGroup = baseGroupOf(config);
	const vid = String(variantId || '');

	for (const g of cmsGroups(config)) {
		let value = selectionValue(g, selection);
		if ((value === undefined || value === '') && baseGroup && g.id === baseGroup.id && vid) {
			value = vid;
		}
		if (value === undefined || value === '') continue;
		const ids = Array.isArray(value) ? value : [value];
		const keys = ids.map((id) => optionUrlKey(config, g.id, vid, String(id))).filter(Boolean);
		if (!keys.length) continue;
		const name = collectionParamName(g);
		if (g.multi) {
			for (const key of keys) p.append(name, key);
		} else {
			p.set(name, keys[0]);
		}
	}

	const n = parseQty(extras?.qty);
	if (n > 1) p.set('qty', String(n));

	const qs = p.toString();
	return qs ? `${base}?${qs}` : base;
}

export function parseShareParams(config: WorkerConfig, search: string): { variantId?: string; selection: Selection } {
	const p = parseConfiguratorSearch(search);
	const selection: Selection = {};
	const groups = cmsGroups(config);
	const baseGroup = baseGroupOf(config);

	const resolveVariant = (raw: string): string | undefined => {
		if (!raw) return undefined;
		const fromVariants = config.variants.find(
			(v) => String(v.id) === raw || String(v.slug) === raw || String(v.cmsId || '') === raw,
		);
		if (fromVariants) return String(fromVariants.slug || fromVariants.id);
		if (!baseGroup) return raw;
		const o = findOption(baseGroup, raw, raw, config);
		return o ? optKey(o) : raw;
	};

	const baseParam = baseGroup ? p.get(collectionParamName(baseGroup)) || p.get(baseGroup.id) || '' : '';
	const variantId = resolveVariant(baseParam) || config.variants[0]?.id;

	for (const g of groups) {
		const keys = paramKeys(p, g);
		if (keys.length === 0) continue;
		const found = keys
			.map((key) => findOption(g, String(variantId || ''), key, config))
			.filter(Boolean)
			.map((o) => optKey(o as { id: string; slug?: unknown }));
		if (found.length === 0) continue;
		selection[g.id] = g.multi ? found : found[0];
	}

	if (baseGroup && variantId && !selection[baseGroup.id]) {
		const o = findOption(baseGroup, variantId, variantId, config);
		const key = o ? optKey(o) : variantId;
		selection[baseGroup.id] = baseGroup.multi ? [key] : key;
	}

	return { variantId, selection };
}

export function useShareUrlSync(config: WorkerConfig | null, sel: { selection?: Selection; variantId?: string }, qty?: number) {
	const [url, setUrl] = useState(() => (typeof window === 'undefined' ? '' : window.location.href.split('?')[0]));

	useEffect(() => {
		if (typeof window === 'undefined' || !config?.groups?.length || !sel.selection || !sel.variantId) return;

		const next = buildShareUrl(
			config,
			String(sel.variantId || ''),
			sel.selection,
			window.location.origin + window.location.pathname,
			{ qty },
		);
		const qs = next.includes('?') ? next.slice(next.indexOf('?')) : '';
		const path = `${window.location.pathname}${qs}${window.location.hash}`;
		const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
		const absolute = `${window.location.origin}${path}`;
		if (path !== current) window.history.replaceState(null, '', path);
		setUrl((prev) => (prev === absolute ? prev : absolute));
	}, [config, sel.selection, sel.variantId, qty]);

	return url;
}
