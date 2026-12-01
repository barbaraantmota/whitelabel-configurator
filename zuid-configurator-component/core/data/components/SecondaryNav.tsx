import React, { useEffect, useId, useRef, useState } from 'react';
import Button from './Button';
import { useT } from '../../i18n';

/**
 * SecondaryNav — review bar with Share (Figma 2213-8873).
 */

export interface SecondaryNavProps {
	count: number;
	reviewLabel?: string;
	children?: React.ReactNode;
	onShare?: () => void;
	shareLabel?: string;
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

export default function SecondaryNav({
	count,
	reviewLabel,
	children,
	onShare,
	shareLabel,
	open,
	onToggle,
	className = '',
}: SecondaryNavProps) {
	const t = useT();
	const review = reviewLabel ?? t('navReview');
	const share = shareLabel ?? t('navShare');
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
