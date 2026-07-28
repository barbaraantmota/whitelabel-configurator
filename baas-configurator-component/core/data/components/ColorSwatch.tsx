import React from 'react';

export interface ColorSwatchProps {
	color: string;
	type?: 'radio' | 'checkbox';
	name: string;
	selected?: boolean;
	disabled?: boolean;
	onSelect?: () => void;
	className?: string;
}

export default function ColorSwatch({
	color,
	type = 'radio',
	name,
	selected = false,
	disabled = false,
	onSelect,
	className = '',
}: ColorSwatchProps) {
	const classes = ['cfg-root', 'cfg-swatch', selected && 'is-selected', disabled && 'is-disabled', className].filter(Boolean).join(' ');

	return (
		<button
			type="button"
			role={type}
			aria-checked={selected}
			aria-label={name}
			title={name}
			disabled={disabled}
			className={classes}
			style={{ '--swatch': color } as React.CSSProperties}
			onClick={() => !disabled && onSelect?.()}
		>
			<span className="cfg-swatch__dot" />
		</button>
	);
}
