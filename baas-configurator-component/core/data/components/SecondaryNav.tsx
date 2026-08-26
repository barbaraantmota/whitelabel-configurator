import React, { useEffect, useId, useRef, useState } from 'react';
import Button from './Button';
import { useT } from '../../i18n';

/**
 * SecondaryNav — "Review my build" bar with Share/Save actions
 * (Figma 2213-8873). All three actions render through <Button />;
 * contextual CSS keeps the designed 18px/regular sizing.
 */

export interface SecondaryNavProps {
	count: number;
	reviewLabel?: string;
	children?: React.ReactNode;
	onShare?: () => void;
	shareLabel?: string;
	onSave?: () => void;
	saveLabel?: string;
	open?: boolean;
	onToggle?: (open: boolean) => void;
	className?: string;
}

function ShareIcon() {
	return (
		<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
			<circle cx="18" cy="5" r="3" stroke="currentColor" strokeWidth="2" />
			<circle cx="6" cy="12" r="3" stroke="currentColor" strokeWidth="2" />
			<circle cx="18" cy="19" r="3" stroke="currentColor" strokeWidth="2" />
			<path d="M8.6 10.7l6.8-3.9M8.6 13.3l6.8 3.9" stroke="currentColor" strokeWidth="2" />
		</svg>
	);
}

function HeartIcon() {
	return (
		<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
			<path
				d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"
				stroke="currentColor"
				strokeWidth="2"
				strokeLinecap="round"
				strokeLinejoin="round"
			/>
		</svg>
	);
}

export default function SecondaryNav({
	count,
	reviewLabel,
	children,
	onShare,
	shareLabel,
	onSave,
	saveLabel,
	open,
	onToggle,
	className = '',
}: SecondaryNavProps) {
	const t = useT();
	const review = reviewLabel ?? t('navReview');
	const share = shareLabel ?? t('navShare');
	const save = saveLabel ?? t('navSave');
	const [internalOpen, setInternalOpen] = useState(false);
	const isControlled = open !== undefined;
	const isOpen = isControlled ? open : internalOpen;
	const panelId = useId();
	const rootRef = useRef<HTMLDivElement>(null);

	const setOpen = (next: boolean): void => {
		if (!isControlled) setInternalOpen(next);
		onToggle?.(next);
	};
	const toggle = (): void => setOpen(!isOpen);

	// Close when clicking anywhere outside the nav (popover behavior).
	useEffect(() => {
		if (!isOpen) return;
		const onPointerDown = (e: PointerEvent): void => {
			const root = rootRef.current;
			if (root && e.target instanceof Node && !root.contains(e.target)) {
				setOpen(false);
			}
		};
		document.addEventListener('pointerdown', onPointerDown);
		return () => document.removeEventListener('pointerdown', onPointerDown);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [isOpen]);

	return (
		<div ref={rootRef} className={`cfg-root cfg-secnav ${className}`.trim()}>
			<div className="cfg-secnav__bar">
				<Button kind="link" onClick={toggle} ariaExpanded={isOpen} ariaControls={panelId} className="cfg-secnav__review">
					{review} ({count})
				</Button>

				<div className="cfg-secnav__actions">
					{onShare && (
						<Button variant="secondary" kind="link" iconLeft={<ShareIcon />} onClick={onShare}>
							{share}
						</Button>
					)}
					{onSave && (
						<Button variant="secondary" kind="link" iconLeft={<HeartIcon />} onClick={onSave}>
							{save}
						</Button>
					)}
				</div>
			</div>

			<div id={panelId} className={`cfg-secnav__collapse${isOpen ? ' is-open' : ''}`} aria-hidden={!isOpen}>
				<div className="cfg-secnav__collapse-inner">
					<div className="cfg-secnav__panel">{children}</div>
				</div>
			</div>
		</div>
	);
}
