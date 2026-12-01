import React, { useEffect, useState } from 'react';
import { useT } from '../../i18n';
import type { WorkerGroup } from '../useConfiguratorData';
import type { ImageSection } from '../previewMode';

export interface ScrollSectionsProps {
	sections: ImageSection[];
	imagesFor: (g: WorkerGroup) => string[];
	alt: string;
	renderGroup: (g: WorkerGroup) => React.ReactNode;
	/** Rendered inside the first `.cfg-section` (options column). */
	header?: React.ReactNode;
	/** Rendered in the last `.cfg-section` when summary is inline. */
	footer?: React.ReactNode;
}

function SectionMedia({ images, alt }: { images: string[]; alt: string }) {
	const t = useT();
	const [index, setIndex] = useState(0);
	const key = images.join('|');

	useEffect(() => {
		setIndex(0);
	}, [key]);

	if (images.length === 0) {
		return <div className="cfg-section__media" aria-hidden="true" />;
	}
	const src = images[Math.min(index, images.length - 1)];
	const multi = images.length > 1;

	return (
		<div className="cfg-section__media">
			<div className="cfg-section__media-inner">
				<img className="cfg-section__image" src={src} alt={alt} />
				{multi ? (
					<div className="cfg-section__arrows">
						<button
							type="button"
							className="cfg-preview__arrow"
							aria-label={t('previousView')}
							onClick={() => setIndex((n) => (n - 1 + images.length) % images.length)}
						>
							‹
						</button>
						<button
							type="button"
							className="cfg-preview__arrow"
							aria-label={t('nextView')}
							onClick={() => setIndex((n) => (n + 1) % images.length)}
						>
							›
						</button>
					</div>
				) : null}
			</div>
		</div>
	);
}

export default function ScrollSections({ sections, imagesFor, alt, renderGroup, header, footer }: ScrollSectionsProps) {
	if (sections.length === 0) {
		if (!header && !footer) return null;
		return (
			<div className="cfg-page__groups">
				<div className="cfg-section">
					<div className="cfg-container">
						{header}
						{footer}
					</div>
				</div>
			</div>
		);
	}
	const last = sections.length - 1;
	return (
		<div className="cfg-page__groups">
			{sections.map((sec, index) => {
				const images = sec.imageGroup ? imagesFor(sec.imageGroup) : [];
				return (
					<div key={sec.id} className="cfg-section">
						{sec.imageGroup ? <SectionMedia images={images} alt={alt} /> : null}
						{sec.groups.map((g, i) => (
							<div key={g.id} className="cfg-container">
								{index === 0 && i === 0 ? header : null}
								{renderGroup(g)}
							</div>
						))}
						{index === last && footer ? <div className="cfg-container">{footer}</div> : null}
					</div>
				);
			})}
		</div>
	);
}
