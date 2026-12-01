import React from 'react';

export interface HeroProps {
	title: string;
	intro?: string;
	children?: React.ReactNode; // e.g. the "Check our Essential models" link
}

export default function Hero({ title, intro, children }: HeroProps) {
	return (
		<header className="cfg-hero">
			<h1 className="cfg-hero__title">{title}</h1>
			{intro && <p className="cfg-hero__intro">{intro}</p>}
			{children && <p className="cfg-hero__alt">{children}</p>}
		</header>
	);
}
