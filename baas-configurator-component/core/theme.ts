import type React from 'react';

export const CSS_VARS = {
	/* ---- core identity ---- */
	accent: '--cfg-accent', // buttons, links, selected states
	onAccent: '--cfg-on-accent', // text/icons on an accent fill — set this if accent is light
	text: '--cfg-text', // primary text
	textSoft: '--cfg-text-soft', // hero intro, card text — NOT derived from `text`; a brand overriding `text` should set this too
	muted: '--cfg-muted', // secondary text, chip borders
	textQuiet: '--cfg-text-quiet', // "Previous" link, placeholders, secondary buttons
	textAction: '--cfg-text-action', // secnav Share / Save colour
	danger: '--cfg-danger', // required markers, form errors
	font: '--cfg-font', // font stack

	/* ---- surfaces ---- */
	surface: '--cfg-surface', // page, navs, panels, inputs
	surfaceMuted: '--cfg-surface-muted', // info cards, tooltips
	cardBg: '--cfg-card-bg', // option card resting
	cardBgSelected: '--cfg-card-bg-selected', // option card selected
	previewBg: '--cfg-preview-bg', // preview panel
	rowHover: '--cfg-row-hover', // table row hover / bg cells
	scrim: '--cfg-scrim', // modal backdrop

	/* ---- lines & borders ---- */
	border: '--cfg-border', // dividers, card outlines
	navBorder: '--cfg-nav-border', // checkout nav top border
	secnavBorder: '--cfg-secnav-border', // secondary nav top border
	tabBorder: '--cfg-tab-border', // tab underline (unselected)
	cellBorder: '--cfg-cell-border', // table row dividers
	modalBorder: '--cfg-modal-border', // modal card outline
	inputBorder: '--cfg-modal-input-border', // inputs, selects, copy field

	/* ---- shape ---- */
	radius: '--cfg-radius', // cards, buttons, thumbs
	radiusSm: '--cfg-radius-sm', // chips, badges, inputs
	radiusLg: '--cfg-radius-lg', // review popover
	radiusXl: '--cfg-radius-xl', // badge pill
	radiusModal: '--cfg-radius-modal', // modal card

	/* ---- depth ---- */
	shadow: '--cfg-shadow', // generic card shadow
	shadowCard: '--cfg-shadow-card', // summary table
	shadowPopover: '--cfg-shadow-popover', // review panel
	shadowNav: '--cfg-shadow-nav', // checkout nav

	/* ---- component accents ---- */
	arrowBg: '--cfg-arrow-bg', // preview carousel arrows
	arrowBgHover: '--cfg-arrow-bg-hover', // set alongside arrowBg — it is not derived
	cellText: '--cfg-cell-text', // table primary text

	/* ---- motion ---- */
	duration: '--cfg-duration-fast', // hover/selection transitions
	durationPulse: '--cfg-duration-pulse', // loading-screen pulse

	/* ---- layout knobs ---- */
	formPaddingX: '--cfg-form-padding-x', // form column gutter (nav bleed follows it)
	previewHMobile: '--cfg-preview-h-mobile', // sticky preview height on mobile (tabs pin below it)
	swatchCols: '--cfg-swatch-cols', // swatches per row
	swatchSize: '--cfg-swatch-size', // swatch diameter
	thumbSize: '--cfg-thumb-size', // option card thumbnail
	reviewMaxH: '--cfg-review-max-h', // review popover height
	summaryLabelW: '--cfg-summary-label-w', // summary label column
} as const;

export type ThemeVar = keyof typeof CSS_VARS;

/** All CSS-backed keys are optional strings; `logo` is the one non-CSS field. */
export type Theme = Partial<Record<ThemeVar, string>> & {
	/** Brand logo URL, rendered on the loading screen — not a CSS variable. */
	logo?: string;
};

const VAR_KEYS = Object.keys(CSS_VARS) as ThemeVar[];

/** Theme → inline style object of CSS variables (only the defined keys). */
export function themeToCssVars(theme: Theme = {}): React.CSSProperties {
	const vars: Record<string, string> = {};

	for (const key of VAR_KEYS) {
		const value = theme[key];
		if (typeof value === 'string' && value !== '') {
			vars[CSS_VARS[key]] = value;
		}
	}

	return vars as React.CSSProperties;
}

export function themeToCssText(theme: Theme = {}, selector = '.cfg-root'): string {
	const body = VAR_KEYS.filter((key) => typeof theme[key] === 'string' && theme[key] !== '')
		.map((key) => `${CSS_VARS[key]}: ${theme[key]};`)
		.join('\n\t');

	return body ? `${selector} {\n\t${body}\n}` : '';
}

export function mergeThemes(...themes: (Theme | undefined)[]): Theme {
	return Object.assign({}, ...themes.filter(Boolean)) as Theme;
}
