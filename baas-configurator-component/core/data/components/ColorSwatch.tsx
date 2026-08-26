import React from 'react';

export interface ColorSwatchProps {
	color: string;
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
	const classes = [
		'cfg-root',
		'cfg-swatch',
		isSelected && 'is-selected',
		disabled && 'is-disabled',
		isLocked && 'is-locked',
		className,
	].filter(Boolean).join(' ');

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
			style={{ '--swatch': color } as React.CSSProperties}
			onClick={() => !disabled && !locked && onSelect?.()}
		>
			<span className="cfg-swatch__dot" />
		</button>
	);
}
