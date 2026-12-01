import type { WorkerGroup } from './core/data/useConfiguratorData';

/** Tab id when Settings `step` is empty or Step 1. */
export const DEFAULT_SECTION = 'step-1';
export const SUMMARY_SECTION = 'summary';

export const isRequired = (g: WorkerGroup): boolean => !!g.required;

export const isOptional = (g: WorkerGroup): boolean => !g.required;

export const isMulti = (g: WorkerGroup): boolean => !!g.multi;

export const hasNoDefault = (g: WorkerGroup): boolean => isRequired(g) && !g.selectedByDefault;

/** Nested group: Settings `parent` (collection slug). */
export const parentOf = (g: WorkerGroup): string | undefined => {
	const p = String(g.parent || '').trim();
	return p || undefined;
};

function compactStep(raw: string): string {
	return String(raw || '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '');
}

/** Tab id from Settings `step`. Empty / missing / Step 1 → `step-1`. */
export const sectionOf = (g: WorkerGroup): string => {
	const raw = String(g.step || g.section || '')
		.toLowerCase()
		.trim();
	const compact = compactStep(raw);
	if (!compact || compact === 'step1' || compact === '1') return DEFAULT_SECTION;
	if (compact === 'step2' || compact === '2') return 'step-2';
	if (compact === 'step3' || compact === '3') return 'step-3';
	return (
		raw
			.replace(/\s+/g, '-')
			.replace(/[^a-z0-9-]/g, '') || DEFAULT_SECTION
	);
};
