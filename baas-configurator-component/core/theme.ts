/**
 * Theme layer — one typed place for brand variables.
 *
 * Every key maps 1:1 to a --cfg-* custom property consumed by
 * configurator.css. Applying a theme = setting those variables inline on
 * .cfg-root, which beats the stylesheet defaults. Only the keys a brand
 * defines are set — everything else falls back to the CSS defaults, so a
 * theme can be as small as { accent: "#e30613" }.
 */

export interface Theme {
	/* core identity */
	accent?: string; // --cfg-accent      buttons, links, selected states
	text?: string; // --cfg-text        primary text
	muted?: string; // --cfg-muted       secondary text, chip borders
	textSoft?: string; // --cfg-text-soft   hero intro, card text (60% text)
	font?: string; // --cfg-font        font stack

	/* surfaces */
	surface?: string; // --cfg-surface           page, navs, panels, inputs
	surfaceMuted?: string; // --cfg-surface-muted     info cards
	cardBg?: string; // --cfg-card-bg           option card resting
	cardBgSelected?: string; // --cfg-card-bg-selected  option card selected
	previewBg?: string; // --cfg-preview-bg        preview panel
	rowHover?: string; // --cfg-row-hover         table row hover / bg cells

	/* lines & borders */
	border?: string; // --cfg-border        dividers
	navBorder?: string; // --cfg-nav-border    checkout nav top border
	secnavBorder?: string; // --cfg-secnav-border secondary nav top border
	tabBorder?: string; // --cfg-tab-border    tab underline (unselected)
	cellBorder?: string; // --cfg-cell-border   table row dividers

	/* shape & depth */
	radius?: string; // --cfg-radius        cards, buttons, inputs
	radiusSm?: string; // --cfg-radius-sm     chips, badges
	radiusLg?: string; // --cfg-radius-lg     review popover
	shadow?: string; // --cfg-shadow        option card shadow
	arrowBg?: string; // --cfg-arrow-bg      preview carousel arrows

	/* component accents */
	navPrevious?: string; // --cfg-nav-previous  "Previous" link colour
	secnavAction?: string; // --cfg-secnav-action Share/Save colour
	cellText?: string; // --cfg-cell-text     table primary text

	/* layout knobs */
	swatchCols?: string; // --cfg-swatch-cols       swatches per row
	reviewMaxH?: string; // --cfg-review-max-h      review popover height
	summaryLabelW?: string; // --cfg-summary-label-w   summary label column
}

const VAR_MAP: Record<keyof Theme, string> = {
	accent: '--cfg-accent',
	text: '--cfg-text',
	muted: '--cfg-muted',
	textSoft: '--cfg-text-soft',
	font: '--cfg-font',
	surface: '--cfg-surface',
	surfaceMuted: '--cfg-surface-muted',
	cardBg: '--cfg-card-bg',
	cardBgSelected: '--cfg-card-bg-selected',
	previewBg: '--cfg-preview-bg',
	rowHover: '--cfg-row-hover',
	border: '--cfg-border',
	navBorder: '--cfg-nav-border',
	secnavBorder: '--cfg-secnav-border',
	tabBorder: '--cfg-tab-border',
	cellBorder: '--cfg-cell-border',
	radius: '--cfg-radius',
	radiusSm: '--cfg-radius-sm',
	radiusLg: '--cfg-radius-lg',
	shadow: '--cfg-shadow',
	arrowBg: '--cfg-arrow-bg',
	navPrevious: '--cfg-nav-previous',
	secnavAction: '--cfg-secnav-action',
	cellText: '--cfg-cell-text',
	swatchCols: '--cfg-swatch-cols',
	reviewMaxH: '--cfg-review-max-h',
	summaryLabelW: '--cfg-summary-label-w',
};

/** Theme → inline style object of CSS variables (only the defined keys). */
export function themeToCssVars(theme: Theme = {}): React.CSSProperties {
	const vars: Record<string, string> = {};
	(Object.keys(theme) as (keyof Theme)[]).forEach((key) => {
		const value = theme[key];
		if (value !== undefined && VAR_MAP[key]) vars[VAR_MAP[key]] = value;
	});
	return vars as React.CSSProperties;
}

// Type-only React import for CSSProperties without a runtime dependency.
import type React from 'react';
