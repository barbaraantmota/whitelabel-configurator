import React from 'react';

export interface ButtonProps {
	children?: React.ReactNode;
	variant?: 'primary' | 'secondary';
	kind?: 'button' | 'link';
	iconLeft?: boolean | React.ReactNode;
	iconRight?: boolean | React.ReactNode;
	onClick?: (event: React.MouseEvent<HTMLButtonElement | HTMLAnchorElement>) => void;
	href?: string;
	target?: string;
	disabled?: boolean;
	/** Native button type when rendering a <button>. */
	type?: 'button' | 'submit';
	/** For toggle buttons (e.g. expanders). */
	ariaExpanded?: boolean;
	ariaControls?: string;
	/** Native tooltip text (e.g. blocked-state hint). */
	title?: string;
	/** Accessible name when the visible label is hidden (icon-only). */
	ariaLabel?: string;
	/** Visually/semantically disabled but still interactive (hover + click). */
	ariaDisabled?: boolean;
	className?: string;
}

function Chevron({ direction }: { direction: 'left' | 'right' }) {
	return (
		<svg
			className="cfg-btn__icon"
			width="18"
			height="18"
			viewBox="0 0 22 22"
			fill="none"
			aria-hidden="true"
			style={direction === 'left' ? { transform: 'scaleX(-1)' } : undefined}
		>
			<path d="M8.25 4.583 14.667 11 8.25 17.417" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
		</svg>
	);
}

const renderIcon = (icon: boolean | React.ReactNode, direction: 'left' | 'right'): React.ReactNode => {
	if (icon === true) return <Chevron direction={direction} />;
	if (icon) return <span className="cfg-btn__icon">{icon}</span>;
	return null;
};

export default function Button({
	children,
	variant = 'primary',
	kind = 'button',
	iconLeft = false,
	iconRight = false,
	onClick,
	href,
	target,
	disabled = false,
	type = 'button',
	ariaExpanded,
	ariaControls,
	title,
	ariaDisabled,
	ariaLabel,
	className = '',
}: ButtonProps) {
	const classes = [
		'cfg-btn',
		`cfg-btn--${variant}`,
		`cfg-btn--${kind}`,
		iconLeft && 'cfg-btn--icon-left',
		iconRight && 'cfg-btn--icon-right',
		(disabled || ariaDisabled) && 'is-disabled',
		className,
	]
		.filter(Boolean)
		.join(' ');

	const content = (
		<>
			{renderIcon(iconLeft, 'left')}
			{children != null && children !== '' && <span className="cfg-btn__label">{children}</span>}
			{renderIcon(iconRight, 'right')}
		</>
	);

	if (href && !disabled) {
		return (
			<a
				className={classes}
				href={href}
				target={target}
				rel={target === '_blank' ? 'noopener noreferrer' : undefined}
				onClick={onClick}
				aria-expanded={ariaExpanded}
				aria-controls={ariaControls}
				aria-disabled={ariaDisabled || undefined}
				aria-label={ariaLabel}
				title={title}
			>
				{content}
			</a>
		);
	}

	return (
		<button
			type={type}
			className={classes}
			aria-disabled={ariaDisabled || undefined}
			aria-label={ariaLabel}
			title={title}
			onClick={onClick}
			disabled={disabled}
			aria-expanded={ariaExpanded}
			aria-controls={ariaControls}
		>
			{content}
		</button>
	);
}
