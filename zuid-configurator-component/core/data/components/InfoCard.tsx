import React from 'react';
import Button from './Button';

/** InfoCard — small grey card with title, text and a link (Summary step). */

export interface InfoCardProps {
	title: string;
	text: string;
	linkLabel: string;
	href: string;
	onClick?: () => void;
}

export default function InfoCard({ title, text, linkLabel, href, onClick }: InfoCardProps) {
	return (
		<div className="cfg-card">
			<div>
				<p className="cfg-card__title">{title}</p>
				<p className="cfg-card__text">{text}</p>
			</div>
			<Button kind="link" href={href} onClick={onClick} className="cfg-card__link">
				{linkLabel} →
			</Button>
		</div>
	);
}
