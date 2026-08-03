import React, { useEffect, useRef, useState } from 'react';

/**
 * Tooltip — info dot + popover card (Figma 2502-11500).
 *
 * Closed: 18px "i" dot. Click → card with title + text and a close X;
 * Escape and outside-click also close.
 *
 * Renders with span[role=button] elements (not <button>) because it lives
 * INSIDE the option card's <button> — nested buttons are invalid HTML.
 * All pointer events stop propagation so opening the tooltip never toggles
 * the option selection underneath.
 */

export interface TooltipProps {
	title: string;
	text: string;
	/** Controlled open state. When provided, Escape/outside-click do NOT
	 *  close — only the dot and the X (via onOpenChange). */
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
	className?: string;
}

export default function Tooltip({ title, text, open: openProp, onOpenChange, className = '' }: TooltipProps) {
	const controlled = openProp !== undefined;
	const [internalOpen, setInternalOpen] = useState(false);
	const open = controlled ? openProp : internalOpen;
	const setOpen = (v: boolean): void => {
		if (!controlled) setInternalOpen(v);
		onOpenChange?.(v);
	};
	const rootRef = useRef<HTMLSpanElement>(null);

	useEffect(() => {
		if (!open || controlled) return;
		const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
		const onPointerDown = (e: PointerEvent) => {
			const root = rootRef.current;
			if (root && e.target instanceof Node && !root.contains(e.target)) setOpen(false);
		};
		document.addEventListener('keydown', onKey);
		document.addEventListener('pointerdown', onPointerDown);
		return () => {
			document.removeEventListener('keydown', onKey);
			document.removeEventListener('pointerdown', onPointerDown);
		};
	}, [open, controlled]);

	const stop = (e: React.SyntheticEvent): void => {
		e.stopPropagation();
		e.preventDefault();
	};

	const toggle = (e: React.SyntheticEvent): void => {
		stop(e);
		setOpen(!open);
	};

	const onKeyToggle = (e: React.KeyboardEvent): void => {
		if (e.key === 'Enter' || e.key === ' ') toggle(e);
	};

	return (
		<span
			ref={rootRef}
			className={`cfg-tooltip ${open ? 'is-open' : ''} ${className}`.trim()}
			onClick={stop}
			onPointerDown={(e) => e.stopPropagation()}
		>
			<span
				role="button"
				tabIndex={0}
				aria-expanded={open}
				aria-label={`More about ${title}`}
				className="cfg-tooltip__dot"
				onClick={toggle}
				onKeyDown={onKeyToggle}
			>
				<span className="cfg-tooltip__dot-core" aria-hidden="true" />
			</span>

			{open && (
				<span className="cfg-tooltip__card" role="note">
					<span className="cfg-tooltip__title">{title}</span>
					<span className="cfg-tooltip__text">{text}</span>
					<span role="button" tabIndex={0} aria-label="Close" className="cfg-tooltip__close" onClick={toggle} onKeyDown={onKeyToggle}>
						<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
							<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
						</svg>
					</span>
				</span>
			)}
		</span>
	);
}
