import type { WorkerGroup } from './core/data/useConfiguratorData';
import type { CopyKey } from './core/i18n';

/**
 * Step navigation definitions.
 * Step IDs ('step-1', 'step-2', 'step-3') match the Webflow Option field values.
 * Labels live in core/i18n — map `labelKey` through `t()` when rendering.
 */
export const SECTIONS: { id: string; labelKey: CopyKey }[] = [
	{ id: 'step-1', labelKey: 'sectionDesign' },
	{ id: 'step-2', labelKey: 'sectionParts' },
	{ id: 'step-3', labelKey: 'sectionAccessories' },
	{ id: 'summary', labelKey: 'sectionSummary' },
];

/**
 * Dynamic helper functions reading CMS properties from Cloudflare Worker payload
 */
export const sectionOf = (g: WorkerGroup): string => {
	const raw = String(g.section || 'step-1')
		.toLowerCase()
		.trim()
		.replace(/\s+/g, '-');
	if (raw === 'step1' || raw === 'step-1' || raw === 'your-bike') return 'step-1';
	if (raw === 'step2' || raw === 'step-2') return 'step-2';
	if (raw === 'step3' || raw === 'step-3') return 'step-3';
	return raw;
};

export const isRequired = (g: WorkerGroup): boolean => !!g.required;

export const isOptional = (g: WorkerGroup): boolean => !g.required;

export const isMulti = (g: WorkerGroup): boolean => !!g.multi;

export const hasNoDefault = (g: WorkerGroup): boolean => isRequired(g) && !g.selectedByDefault;

export const parentOf = (g: WorkerGroup): string | undefined => {
	const CHILD_GROUPS: Record<string, string> = {
		tubes: 'tyres',
		'hub-choice': 'tyres',
		'bottle-holder-model': 'bottle-holder',
		'logo-color': 'frame',
		'hub-selection': 'wheels',
		'decal-color': 'wheels',
		finish: 'wheels',
	};
	return CHILD_GROUPS[g.id];
};

export const PARENT_OPTION_FILTER = ['logo-color', 'hub-selection', 'decal-color', 'finish'];

/** If the current pick is unavailable, select the first remaining option (never leave empty). */
export const FALLBACK_FIRST_OPTION = ['logo-color'];

export const PREVIEW_FULLBLEED = ['frame'];

/** Back → front (lowest z-index first). `group:image2` uses that group's CMS image-2. */
export const PREVIEW_LAYERS = [
	'groupsets:image2',
	'tyres',
	'wheels',
	'decal-color',
	'frame',
	'logo-color',
	'cockpit',
	'groupsets',
	'saddles',
	'configurator-bidonhouder',
	'pedals',
	'oversized-pulley-wheel',
	'add-ons',
] as const;

export const PREVIEW_GROUPS = ['groupsets', 'wheels', 'decal-color', 'saddles', 'oversized-pulley-wheel', 'pedals', 'tyres', 'add-ons', 'logo-color'];
export const PREVIEW_TOOLTIP_GROUPS = ['groupsets', 'wheels', 'saddles', 'oversized-pulley-wheel', 'pedals', 'tyres'] as const;
export type PreviewTooltipGroupId = (typeof PREVIEW_TOOLTIP_GROUPS)[number];
