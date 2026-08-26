import React from 'react';

/**
 * TableCell / TableRow — summary & price-breakdown table primitives.
 *
 * Converted from Figma component set 2141-2706 (INT–BAAS).
 * Styles live in configurator.css — import it once at your entry point.
 *
 * Figma property → prop mapping (all orthogonal modifiers):
 *   Variant: Header | Body | Secondary  → variant
 *   Size:    Default | Small | Large    → size ("large" = bold totals row)
 *   Align:   Left | Right               → align
 *   Background / Divider                → background / divider
 *   Status=Hover                        → real :hover via <TableRow interactive>
 */

export type TableCellVariant = 'header' | 'body' | 'secondary';
export type TableCellSize = 'default' | 'small' | 'large';
export type TableCellAlign = 'left' | 'right';

export interface TableCellProps {
	variant?: TableCellVariant;
	size?: TableCellSize;
	align?: TableCellAlign;
	background?: boolean;
	divider?: boolean;
	children: React.ReactNode;
	className?: string;
}

export function TableCell({
	variant = 'body',
	size = 'default',
	align = 'left',
	background = false,
	divider = true,
	children,
	className = '',
}: TableCellProps) {
	const classes = [
		'cfg-cell',
		`cfg-cell--${variant}`,
		`cfg-cell--${size}`,
		align === 'right' && 'cfg-cell--right',
		background && 'cfg-cell--bg',
		divider && 'cfg-cell--divider',
		className,
	]
		.filter(Boolean)
		.join(' ');

	return (
		<div className={classes}>
			<span className="cfg-cell__content">{children}</span>
		</div>
	);
}

export interface TableRowProps {
	/** Adds the Secondary hover background across the row (Figma Status=Hover). */
	interactive?: boolean;
	onClick?: () => void;
	children: React.ReactNode;
	className?: string;
}

/** Lays cells out in columns; put label (left) and value (right) cells inside. */
export function TableRow({ interactive = false, onClick, children, className = '' }: TableRowProps) {
	const classes = ['cfg-row', interactive && 'cfg-row--interactive', className].filter(Boolean).join(' ');

	return (
		<div
			className={classes}
			onClick={onClick}
			role={interactive ? 'button' : undefined}
			tabIndex={interactive ? 0 : undefined}
			onKeyDown={
				interactive && onClick
					? (e) => {
							if (e.key === 'Enter' || e.key === ' ') {
								e.preventDefault();
								onClick();
							}
						}
					: undefined
			}
		>
			{children}
		</div>
	);
}
