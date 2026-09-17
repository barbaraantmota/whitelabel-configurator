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

/** CMS slug when present, otherwise the Webflow item id. */
function optionUrlKey(
	config: WorkerConfig | null | undefined,
	groupId: string,
	variantId: string,
	raw: string,
): string {
	const g = config?.groups.find((x) => x.id === groupId);
	const o = findOption(g, variantId, raw, config);
	return o ? optKey(o) : raw;
}

/** Webflow links sometimes use a second `?` (`?i=essentials?f=gravel`) instead of `&`. */
export function parseConfiguratorSearch(search: string): URLSearchParams {
	const q = String(search || '').split('#')[0];
	const raw = q.startsWith('?') ? q.slice(1) : q;
	return new URLSearchParams(raw.replace(/\?/g, '&'));
}

export function modeFromSearch(search: string): 'essentials' | 'signature' {
	const i = String(parseConfiguratorSearch(search).get('i') || '').toLowerCase();
	return i === 'essentials' || i === 'essential' ? 'essentials' : 'signature';
}

export function familyFromSearch(search: string): 'aero' | 'gravel' | null {
	const f = String(parseConfiguratorSearch(search).get('f') || '').toLowerCase();
	if (f === 'gravel' || f === 'aero') return f;
	return null;
}

const DERIVED_LEASE_KEYS = ['code', 'omschrijving', 'inkoopprijs'] as const;

export function parseQty(raw: unknown): number {
	const n = Number(raw);
	if (!Number.isFinite(n) || n < 1) return 1;
	return Math.min(5, Math.round(n));
}

/** `/lease` plus the current configurator query (option IDs only). */
export function leasePathFromSearch(search?: string): string {
	const raw = search ?? (typeof window !== 'undefined' ? window.location.search : '');
	const params = parseConfiguratorSearch(raw);
	for (const key of DERIVED_LEASE_KEYS) params.delete(key);
	const q = params.toString();
	return q ? `/lease?${q}` : '/lease';
}

/** `/lease` from the live selection so landings that only have `i`/`f` still send `m`. */
export function leasePathFromState(
	config: WorkerConfig | null | undefined,
	variantId: string,
	selection: Selection,
	mode?: 'essentials' | 'signature',
	family?: 'aero' | 'gravel' | null,
	qty?: number,
): string {
	const params = new URLSearchParams();
	params.set('i', mode === 'essentials' ? 'essentials' : 'signature');
	if (family) params.set('f', family);
	if (variantId) params.set('m', variantId);

	for (const [groupId, value] of Object.entries(selection || {})) {
		if (value == null || value === '') continue;
		const g = config?.groups.find((x) => x.id === groupId);
		const ids = Array.isArray(value) ? value : [value];
		const keys = ids
			.map((id) => optionUrlKey(config, groupId, variantId, String(id)))
			.filter(Boolean);
		if (!keys.length) continue;
		const multi = !!(g?.multi || groupId === 'add-ons');
		if (multi) {
			for (const key of keys) params.append(groupId, key);
		} else {
			params.set(groupId, keys[0]);
		}
	}

	const n = parseQty(qty);
	params.set('qty', String(n));

	const q = params.toString();
	return q ? `/lease?${q}` : '/lease';
}

const findOpt = (g: WorkerGroup, variantId: string, key: string, config?: WorkerConfig) =>
	findOption(g, variantId, key, config);

function paramKeys(p: URLSearchParams, g: WorkerGroup): string[] {
	const repeated = p.getAll(g.id).flatMap((v) => String(v).split(',').map((s) => s.trim()).filter(Boolean));
	if (g.multi || g.id === 'add-ons') return repeated;
	if (repeated.length) return [repeated[0]];
	return [];
}

export function buildShareUrl(config: WorkerConfig, variantId: string, selection: Selection, baseUrl?: string): string {
	const base = baseUrl ?? (typeof window !== 'undefined' ? window.location.origin + window.location.pathname : '');
	const p = new URLSearchParams();
	p.set('m', variantId);
	for (const g of config.groups) {
		const v = selection[g.id];
		if (v === undefined) continue;
		const ids = Array.isArray(v) ? v : [v];
		const keys = ids
			.map((id) => optionUrlKey(config, g.id, variantId, String(id)))
			.filter(Boolean);
		if (!keys.length) continue;
		if (g.multi || g.id === 'add-ons') {
			for (const key of keys) p.append(g.id, key);
		} else {
			p.set(g.id, keys[0]);
		}
	}
	return `${base}?${p.toString()}`;
}

export function parseShareParams(config: WorkerConfig, search: string): { variantId?: string; selection: Selection } {
	const p = parseConfiguratorSearch(search);
	const urlMode = String(p.get('i') || '').toLowerCase();
	const isEssentials = urlMode === 'essentials' || urlMode === 'essential';
	const m = p.get('m') || p.get('model') || '';
	const buildGroup = config.groups.find((g) => g.id === 'buildTypes' || g.id === 'build-types');
	const allBuildOpts = buildGroup
		? Object.values(buildGroup.options || {}).find((arr) => Array.isArray(arr) && arr.length > 0) || []
		: [];
	const match = m
		? config.variants.find((v) => String(v.id) === m || String(v.slug) === m || String((v as { cmsId?: string }).cmsId) === m) ||
			allBuildOpts.find((o) => o.id === m || o.slug === m || (o as { cmsId?: string }).cmsId === m)
		: undefined;
	const variantId = match ? String((match as { slug?: string }).slug || match.id) : m || undefined;
	const selection: Selection = {};
	const familyParam = (p.get('f') || '').toLowerCase();
	if (familyParam === 'aero' || familyParam === 'gravel') selection.families = familyParam;

	const SIGNATURE_MODELS = new Set(['novel-aero', 'novel-gravel', 'novel-aero-frameset', 'novel-gravel-frameset']);
	const essGroup = config.groups.find((g) => g.id === 'essentials');
	const essOpts = (() => {
		const fromLegacy = essGroup
			? Object.values(essGroup.options || {}).find((arr) => Array.isArray(arr) && arr.length > 0) || []
			: [];
		if (fromLegacy.length > 0) return fromLegacy;
		return allBuildOpts.filter((o) => !!(o as { essential?: boolean }).essential);
	})();
	const essKey = p.get('essentials') || p.get('buildTypes') || '';
	const essHit =
		essOpts.find((o) => essKey && (o.id === essKey || o.slug === essKey || o.variantSlug === essKey)) ||
		essOpts.find((o) => m && (o.id === m || o.slug === m)) ||
		essOpts.find((o) => m && !SIGNATURE_MODELS.has(m) && o.variantSlug === m);

	if (isEssentials) {
		if (essHit) {
			selection.buildTypes = String(essHit.slug || essHit.id);
			if (essGroup) selection.essentials = essHit.id;
		}
		const resolved = essHit ? String(essHit.slug || essHit.variantSlug || essHit.id) : undefined;
		const vid = resolved || (variantId && !SIGNATURE_MODELS.has(variantId) ? variantId : undefined);
		if (!vid) return { variantId: resolved, selection };
		for (const g of config.groups) {
			if (g.id === 'families' || g.id === 'buildTypes' || g.id === 'build-types' || g.id === 'essentials') continue;
			const keys = paramKeys(p, g);
			if (keys.length === 0) continue;
			const found = keys.map((key) => findOpt(g, vid, key, config)).filter(Boolean).map((o) => (o as { id: string }).id);
			if (found.length === 0) continue;
			selection[g.id] = g.multi || g.id === 'add-ons' ? found : found[0];
		}
		return { variantId: resolved, selection };
	}

	const buildKey = p.get('buildTypes') || p.get('build-types') || m;
	const buildHit = allBuildOpts.find(
		(o) =>
			!!buildKey &&
			!(o as { essential?: boolean }).essential &&
			(o.id === buildKey || o.slug === buildKey || (o as { cmsId?: string }).cmsId === buildKey),
	);
	if (buildHit) selection.buildTypes = String(buildHit.slug || buildHit.id);
	else if (variantId) selection.buildTypes = variantId;
	const vid = (buildHit ? String(buildHit.slug || buildHit.id) : undefined) ?? variantId ?? config.variants[0]?.id;
	if (!vid) return { variantId, selection };
	for (const g of config.groups) {
		if (g.id === 'families' || g.id === 'buildTypes' || g.id === 'build-types' || g.id === 'essentials') continue;
		const keys = paramKeys(p, g);
		if (keys.length === 0) continue;
		const found = keys.map((key) => findOpt(g, vid, key, config)).filter(Boolean).map((o) => (o as { id: string }).id);
		if (found.length === 0) continue;
		selection[g.id] = g.multi || g.id === 'add-ons' ? found : found[0];
	}
	return { variantId, selection };
}

export function useShareUrlSync(
	config: any,
	sel: any,
	isMulti: (g: any) => boolean,
	mode?: 'essentials' | 'signature',
	family?: 'aero' | 'gravel' | null,
	qty?: number,
) {
	const [url, setUrl] = useState(() => (typeof window === 'undefined' ? '' : window.location.href));

	useEffect(() => {
		if (typeof window === 'undefined' || !config || !sel.selection) return;

		const params = parseConfiguratorSearch(window.location.search);

		params.set('i', mode === 'essentials' ? 'essentials' : 'signature');
		if (family) params.set('f', family);
		else params.delete('f');

		const hasEssential = !!(
			sel.selection?.essentials ||
			(mode === 'essentials' && (sel.selection?.buildTypes || sel.selection?.['build-types']))
		);
		if (mode === 'essentials' && !hasEssential && !sel.variantId) {
			params.delete('m');
			params.delete('buildTypes');
			params.delete('build-types');
			params.delete('essentials');
		} else if (sel.variantId) {
			params.set('m', sel.variantId);
		}

		// 2. Iterate through selected group options and set URL search params
		Object.entries(sel.selection).forEach(([groupId, value]) => {
			if (!value) {
				params.delete(groupId);
				return;
			}

			const variantId = String(sel.variantId || '');
			if (Array.isArray(value)) {
				params.delete(groupId);
				for (const id of value) {
					if (id) params.append(groupId, optionUrlKey(config, groupId, variantId, String(id)));
				}
			} else if (typeof value === 'string' || typeof value === 'number') {
				params.set(groupId, optionUrlKey(config, groupId, variantId, String(value)));
			}
		});

		const n = parseQty(qty);
		if (n > 1) params.set('qty', String(n));
		else params.delete('qty');

		// 3. Update browser URL without forcing a page reload
		const path = `${window.location.pathname}?${params.toString()}`;
		window.history.replaceState(null, '', path);
		setUrl(`${window.location.origin}${path}`);
	}, [config, sel.selection, sel.variantId, mode, family, qty]);

	return url;
}
