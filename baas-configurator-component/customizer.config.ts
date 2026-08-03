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
	'add-ons': 'accessories',
};

const MULTI_GROUPS = new Set(['add-ons']);

const OPTIONAL_GROUPS = new Set(['pedals', 'saddles', 'oversized-pulley-wheel']);
export const isOptional = (g: WorkerGroup): boolean => OPTIONAL_GROUPS.has(g.id);

const CHILD_GROUPS: Record<string, string> = {
	'hub-choice': 'tyres', // "Naafkeuze (optioneel)" under Banden
	'bottle-holder-model': 'bottle-holder', // which cage, shown when checked
};

export const REQUIRED_GROUPS = ['frame-sizes', 'carbon-sizes'];

export const PREVIEW_FULLBLEED = ['frame'];

/** Groups whose in-view state drives the preview image (dynamic preview). */
export const PREVIEW_GROUPS = ['frame', 'groupsets', 'wheels', 'tyres', 'saddles', 'oversized-pulley-wheel', 'pedals'];

export interface GroupGuide {
	helpText: string;
	linkLabel: string;
	title: string;
	body: string[];
	table?: [string, string, string];
}
export const GROUP_GUIDES: Record<string, GroupGuide> = {
	'frame-sizes': {
		helpText: 'Don\u2019t know what\u2019s the option for you?',
		linkLabel: 'Check our guide.',
		title: 'Frame size guide',
		body: [],
		table: ['Frame Size', 'Height', 'Inseam Length'],
	},
	'carbon-sizes': {
		helpText: 'Don\u2019t know what\u2019s the option for you?',
		linkLabel: 'Check our guide.',
		title: 'Frame size guide',
		body: [],
		table: ['Cockpit', 'Bar width (tops)', 'Reach'],
	},
};

export const isMulti = (g: WorkerGroup): boolean => g.multi ?? MULTI_GROUPS.has(g.id);
export const sectionOf = (g: WorkerGroup): string => g.section ?? GROUP_SECTIONS[g.id] ?? 'your-bike';
export const parentOf = (g: WorkerGroup): string | undefined => CHILD_GROUPS[g.id];
