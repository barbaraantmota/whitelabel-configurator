import type { Selection, WorkerConfig, WorkerGroup, WorkerOption } from './useConfiguratorData';
import { anyGroupOptions, selectedOptions } from './useConfiguratorData';

export type PreviewMode = 'stack' | 'scroll';

export function previewModeOf(config: WorkerConfig | null | undefined): PreviewMode {
	const raw = config?.preview && typeof config.preview === 'object' && 'mode' in config.preview ? String((config.preview as { mode?: string }).mode || '') : '';
	return raw === 'scroll' ? 'scroll' : 'stack';
}

/** Option collection has a CMS `gallery` (or `image`) field — not Settings. */
export function groupHasImageField(g: WorkerGroup | undefined): boolean {
	if (!g) return false;
	if (g.hasImageField) return true;
	for (const opts of Object.values(g.options || {})) {
		for (const o of opts || []) {
			if (mediaUrls(o.gallery).length || mediaUrl(o.image)) return true;
		}
	}
	return false;
}

export interface ImageSection {
	id: string;
	/** Group that opened this section (has CMS `gallery`). */
	imageGroup: WorkerGroup | null;
	groups: WorkerGroup[];
}

/** A group with `gallery` starts a section; groups without one attach to the previous. */
export function bucketImageSections(groups: WorkerGroup[]): ImageSection[] {
	const buckets: ImageSection[] = [];
	for (const g of groups) {
		if (groupHasImageField(g) || buckets.length === 0) {
			buckets.push({
				id: g.id,
				imageGroup: groupHasImageField(g) ? g : null,
				groups: [g],
			});
		} else {
			buckets[buckets.length - 1].groups.push(g);
		}
	}
	return buckets;
}

export function mediaUrl(raw: unknown): string {
	if (!raw) return '';
	if (typeof raw === 'string') return raw;
	if (Array.isArray(raw)) return mediaUrl(raw[0]);
	if (typeof raw === 'object' && raw && 'url' in raw) return String((raw as { url?: unknown }).url || '');
	return '';
}

export function mediaUrls(raw: unknown): string[] {
	if (!raw) return [];
	const list = Array.isArray(raw) ? raw : [raw];
	const out: string[] = [];
	const seen = new Set<string>();
	for (const item of list) {
		const url = mediaUrl(item);
		if (!url || seen.has(url)) continue;
		seen.add(url);
		out.push(url);
	}
	return out;
}

function imagesFromOptions(opts: WorkerOption[]): string[] {
	for (const o of opts) {
		const gallery = mediaUrls(o.gallery);
		if (gallery.length) return gallery;
		const url = mediaUrl(o.image);
		if (url) return [url];
	}
	return [];
}

export function selectedGroupImages(
	g: WorkerGroup | null | undefined,
	variantId: string,
	selection: Selection,
	options: WorkerOption[],
): string[] {
	if (!g) return [];
	const selected = selectedOptions({ ...g, options: { ...g.options, [variantId]: options } }, variantId, selection);
	const fromSelected = imagesFromOptions(selected);
	if (fromSelected.length) return fromSelected;
	const fromFiltered = imagesFromOptions(options);
	if (fromFiltered.length) return fromFiltered;
	return imagesFromOptions(anyGroupOptions(g));
}

export function selectedGroupImage(
	g: WorkerGroup | null | undefined,
	variantId: string,
	selection: Selection,
	options: WorkerOption[],
): string {
	return selectedGroupImages(g, variantId, selection, options)[0] || '';
}
