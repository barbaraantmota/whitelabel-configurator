import React from 'react';

export interface BadgeProps {
	type: 'price' | 'tag';
	children: React.ReactNode;
	className?: string;
}

export default function Badge({ type, children, className = '' }: BadgeProps) {
	return <span className={`cfg-badge cfg-badge--${type} ${className}`.trim()}>{children}</span>;
}
