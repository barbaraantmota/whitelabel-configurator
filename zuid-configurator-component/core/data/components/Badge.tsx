import React from 'react';

export interface BadgeProps {
	type: 'price' | 'tag';
	icon?: string;
	children: React.ReactNode;
	className?: string;
}

export default function Badge({ type, icon, children, className = '' }: BadgeProps) {
	return (
		<span className={`cfg-badge cfg-badge--${type} ${className}`.trim()}>
			{icon && <img className="cfg-badge__icon" src={icon} alt="" loading="lazy" />}
			{children}
		</span>
	);
}
