import { useEffect, useState } from 'react';
import type { WorkerConfig, WorkerGroup, Selection } from './useConfiguratorData';
import { optionsForModel } from './useConfiguratorData';

const optKey = (o: { id: string; slug?: unknown }): string => (typeof o.slug === 'string' && o.slug ? o.slug : o.id);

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

const findOpt = (g: WorkerGroup, variantId: string, key: string, config?: WorkerConfig) =>
	optionsForModel(g, variantId, config).find((o) => optKey(o) === key || o.id === key);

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
				const o = optionsForModel(g, variantId, config).find((x) => x.id === id);
				return o ? optKey(o) : null;
			})
			.filter(Boolean) as string[];
		if (keys.length) p.set(g.id, keys.join(','));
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
			const raw = p.get(g.id);
			if (!raw) continue;
			const found = raw
				.split(',')
				.map((key) => findOpt(g, vid, key, config))
				.filter(Boolean)
				.map((o) => (o as { id: string }).id);
			if (found.length === 0) continue;
			selection[g.id] = g.multi ? found : found[0];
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
		const raw = p.get(g.id);
		if (!raw) continue;
		const found = raw
			.split(',')
			.map((key) => findOpt(g, vid, key, config))
			.filter(Boolean)
			.map((o) => (o as { id: string }).id);
		if (found.length === 0) continue;
		selection[g.id] = g.multi ? found : found[0];
	}
	return { variantId, selection };
}

export function useShareUrlSync(
	config: any,
	sel: any,
	isMulti: (g: any) => boolean,
	mode?: 'essentials' | 'signature',
	family?: 'aero' | 'gravel' | null,
) {
	const [url, setUrl] = useState(() => (typeof window === 'undefined' ? '' : window.location.href));

	useEffect(() => {
		if (typeof window === 'undefined' || !config || !sel.selection) return;

		const params = parseConfiguratorSearch(window.location.search);

		params.set('i', mode === 'essentials' ? 'essentials' : 'signature');
		if (family) params.set('f', family);
		else params.delete('f');

		const hasEssential = !!(sel.selection?.essentials || (mode === 'essentials' && (sel.selection?.buildTypes || sel.selection?.['build-types'])));
		if (mode === 'essentials' && !hasEssential) {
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

			if (Array.isArray(value)) {
				if (value.length > 0) {
					params.set(groupId, value.join(','));
				} else {
					params.delete(groupId);
				}
			} else if (typeof value === 'string' || typeof value === 'number') {
				params.set(groupId, String(value));
			}
		});

		// 3. Update browser URL without forcing a page reload
		const path = `${window.location.pathname}?${params.toString()}`;
		window.history.replaceState(null, '', path);
		setUrl(`${window.location.origin}${path}`);
	}, [config, sel.selection, sel.variantId, mode, family]);

	return url;
}
