import React from 'react';

export interface TabProps {
	tabName: string;
	selected?: boolean;
	onClick?: () => void;
}

export function Tab({ tabName, selected = false, onClick }: TabProps) {
	return (
		<button type="button" role="tab" aria-selected={selected} className={`cfg-tab${selected ? ' is-selected' : ''}`} onClick={onClick}>
			{tabName}
		</button>
	);
}

export interface TabBarProps {
	tabs: { id: string; label: string }[];
	value: string;
	onChange: (id: string) => void;
	className?: string;
}

export function TabBar({ tabs, value, onChange, className = '' }: TabBarProps) {
	return (
		<div className={`cfg-root cfg-tabbar ${className}`.trim()} role="tablist">
			{tabs.map((t) => (
				<Tab key={t.id} tabName={t.label} selected={t.id === value} onClick={() => onChange(t.id)} />
			))}
		</div>
	);
}
