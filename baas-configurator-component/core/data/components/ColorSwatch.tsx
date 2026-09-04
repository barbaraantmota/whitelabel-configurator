import React from 'react';

export interface ColorSwatchProps {
	color: string;
	/** When set, the dot splits 50/50 on a diagonal (CMS swatch-2). */
	color2?: string;
	type?: 'radio' | 'checkbox';
	name: string;
	selected?: boolean;
	disabled?: boolean;
	locked?: boolean;
	onSelect?: () => void;
	className?: string;
}

export default function ColorSwatch({
	color,
	color2,
	type = 'radio',
	name,
	selected = false,
	disabled = false,
	locked = false,
	onSelect,
	className = '',
}: ColorSwatchProps) {
	const isLocked = !!locked;
	const isSelected = selected || isLocked;
	const split = !!color2;
	const classes = [
		'cfg-root',
		'cfg-swatch',
		isSelected && 'is-selected',
		disabled && 'is-disabled',
		isLocked && 'is-locked',
		split && 'is-split',
		className,
	]
		.filter(Boolean)
		.join(' ');

	return (
		<button
			type="button"
			role={type}
			aria-checked={isSelected}
			aria-disabled={disabled || isLocked || undefined}
			aria-label={name}
			title={name}
			disabled={disabled}
			className={classes}
			style={{ '--swatch': color, ...(split ? { '--swatch-2': color2 } : {}) } as React.CSSProperties}
			onClick={() => !disabled && !locked && onSelect?.()}
		>
			<span className="cfg-swatch__dot">{split ? <span className="cfg-swatch__dot-b" aria-hidden="true" /> : null}</span>
		</button>
	);
}
