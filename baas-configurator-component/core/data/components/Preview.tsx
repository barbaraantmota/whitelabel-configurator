import React, { useEffect, useRef, useState } from 'react';
import { useT } from '../../i18n';

/**
 * Preview — product preview with direction-aware sticky-stack transitions.
 *
 *  - Same transitionKey, new image → hold the previous stack until the next
 *    images are decoded, then instant swap (no empty-layer flash).
 *  - Key change, FORWARD (index increased — scrolling down): new image
 *    slides up from below and stacks over the old one.
 *  - Key change, BACKWARD (index decreased — scrolling up): the old image
 *    slides down and away, un-stacking to reveal the new one beneath.
 */

export interface PreviewProps {
	images: string[];
	/** Identity of the preview source (e.g. active group id). */
	transitionKey?: string;
	/** Position of the source in scroll/document order — drives direction. */
	transitionIndex?: number;
	/** Full-size image (bike shots). false → contained to 70% width. */
	fullWidth?: boolean;
	alt?: string;
	onPrev?: () => void;
	onNext?: () => void;
	duration?: number;
	className?: string;
}

interface Slide {
	key: string;
	index: number;
	images: string[];
	full: boolean;
}

const LOAD_TIMEOUT_MS = 8000;

function waitForImage(url: string): Promise<void> {
	return new Promise((resolve) => {
		const img = new Image();
		let settled = false;
		const done = () => {
			if (settled) return;
			settled = true;
			resolve();
		};
		const finish = () => {
			if (typeof img.decode === 'function') {
				img.decode().then(done, done);
			} else {
				done();
			}
		};
		img.onload = finish;
		img.onerror = done;
		img.src = url;
		if (img.complete) finish();
	});
}

function waitForImages(urls: string[]): Promise<void> {
	if (urls.length === 0) return Promise.resolve();
	return Promise.race([
		Promise.all(urls.map(waitForImage)).then(() => undefined),
		new Promise<void>((resolve) => {
			window.setTimeout(resolve, LOAD_TIMEOUT_MS);
		}),
	]);
}

export default function Preview({
	images,
	transitionKey = 'default',
	transitionIndex = -1,
	fullWidth = true,
	alt,
	onPrev,
	onNext,
	duration = 450,
	className = '',
}: PreviewProps) {
	const t = useT();
	const previewAlt = alt ?? t('productPreview');
	const [current, setCurrent] = useState<Slide>({
		key: transitionKey,
		index: transitionIndex,
		images,
		full: fullWidth,
	});
	const [leaving, setLeaving] = useState<Slide | null>(null);
	const [direction, setDirection] = useState<'forward' | 'backward'>('forward');
	const timer = useRef<number | undefined>(undefined);
	const displayedRef = useRef(current);
	const loadGen = useRef(0);
	displayedRef.current = current;

	useEffect(() => {
		const gen = ++loadGen.current;
		let cancelled = false;

		const commit = () => {
			if (cancelled || gen !== loadGen.current) return;
			setCurrent((cur) => {
				if (transitionKey === cur.key) {
					if (images.join('|') === cur.images.join('|')) return cur;
					return { ...cur, images, full: fullWidth };
				}
				if (images.join('|') !== cur.images.join('|')) {
					setDirection(transitionIndex >= cur.index ? 'forward' : 'backward');
					setLeaving(cur);
					window.clearTimeout(timer.current);
					timer.current = window.setTimeout(() => setLeaving(null), duration);
				}
				return { key: transitionKey, index: transitionIndex, images, full: fullWidth };
			});
		};

		const displayed = displayedRef.current;
		const hold = displayed.images.length > 0 && images.join('|') !== displayed.images.join('|');

		if (!hold) {
			commit();
			return () => {
				cancelled = true;
				window.clearTimeout(timer.current);
			};
		}

		waitForImages(images).then(commit);
		return () => {
			cancelled = true;
			window.clearTimeout(timer.current);
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [transitionKey, transitionIndex, fullWidth, images.join('|')]);

	const slideClass = (state: 'in' | 'out'): string => {
		if (direction === 'forward') {
			// new card stacks over the pinned old one
			return state === 'in' ? 'cfg-preview__slide cfg-preview__slide--enter-up' : 'cfg-preview__slide cfg-preview__slide--under';
		}
		// backward: old card slides away, new one is already beneath
		return state === 'in' ? 'cfg-preview__slide cfg-preview__slide--under' : 'cfg-preview__slide cfg-preview__slide--exit-down';
	};

	const renderSlide = (slide: Slide, state: 'in' | 'out') => (
		<div
			key={slide.key || 'empty'}
			className={[
				leaving ? slideClass(state) : 'cfg-preview__slide cfg-preview__slide--under',
				!slide.full && 'cfg-preview__slide--contained',
			]
				.filter(Boolean)
				.join(' ')}
			style={{ animationDuration: `${duration}ms` }}
		>
			{slide.images.map((src, i) => (
				<img
					key={`${src}-${i}`}
					className="cfg-preview__image"
					style={{ zIndex: i + 1 }}
					src={src}
					alt={state === 'in' && i === 0 ? previewAlt : ''}
				/>
			))}
		</div>
	);

	return (
		<div className={`cfg-preview ${className}`.trim()}>
			{leaving && renderSlide(leaving, 'out')}
			{current.images.length > 0 && renderSlide(current, 'in')}

			{(onPrev || onNext) && (
				<div className="cfg-preview__arrows">
					{onPrev && (
						<button type="button" className="cfg-preview__arrow" aria-label={t('previousView')} onClick={onPrev}>
							‹
						</button>
					)}
					{onNext && (
						<button type="button" className="cfg-preview__arrow" aria-label={t('nextView')} onClick={onNext}>
							›
						</button>
					)}
				</div>
			)}
		</div>
	);
}
