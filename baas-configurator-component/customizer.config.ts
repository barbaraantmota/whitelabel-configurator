import type { WorkerGroup } from './core/data/useConfiguratorData';

/**
 * customizer.config — everything BAAS-specific about the step flow.
 * The worker `section`/`multi` fields win when present; these maps are the
 * fallback until project.baas.js + worker-core pass them through.
 */

export const SECTIONS = [
	{ id: 'your-bike', label: 'Your bike' },
	{ id: 'finishing', label: 'Finishing' },
	{ id: 'accessories', label: 'Accessories' },
	{ id: 'summary', label: 'Summary' },
];

const GROUP_SECTIONS: Record<string, string> = {
	frame: 'your-bike',
	cockpit: 'your-bike',
	'frame-sizes': 'your-bike',
	groupsets: 'your-bike',
	wheels: 'finishing',
	tyres: 'finishing',
	saddles: 'finishing',
	'oversized-pulley-wheel': 'finishing',
	pedals: 'finishing',
	bartape: 'accessories',
	'gps-mount': 'accessories',
	'bottle-holder': 'accessories',
	bikefit: 'accessories',
};

const MULTI_GROUPS = new Set(['bartape', 'gps-mount', 'bottle-holder', 'bikefit']);

const CHILD_GROUPS: Record<string, string> = {
	'hub-choice': 'tyres',
	'bottle-holder-model': 'bottle-holder',
};

export const PREVIEW_FULLBLEED = ['frame'];

export const PREVIEW_GROUPS = ['frame', 'wheels', 'tyres', 'saddles', 'oversized-pulley-wheel', 'pedals'];

export interface GroupGuide {
	helpText: string;
	linkLabel: string;
	title: string;
	table?: [string, string, string];
}
export const GROUP_GUIDES: Record<string, GroupGuide> = {
	'frame-sizes': {
		helpText: 'Don\u2019t know what\u2019s the option for you?',
		linkLabel: 'Check our guide.',
		title: 'Frame size guide',
		table: ['Frame Size', 'Height', 'Inseam Length'],
	},
	'carbon-sizes': {
		helpText: 'Don\u2019t know what\u2019s the option for you?',
		linkLabel: 'Check our guide.',
		title: 'Carbon cockpit size chart',
		table: ['Carbon Size', 'Bar width (tops)', 'Reach'],
	},
};

export const isMulti = (g: WorkerGroup): boolean => g.multi ?? MULTI_GROUPS.has(g.id);
export const sectionOf = (g: WorkerGroup): string => g.section ?? GROUP_SECTIONS[g.id] ?? 'your-bike';
export const parentOf = (g: WorkerGroup): string | undefined => CHILD_GROUPS[g.id];
