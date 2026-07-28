import React, { useEffect, useRef, useState } from 'react';

export interface TooltipProps {
	title: string;
	text: string;
	className?: string;
}

export default function Tooltip({ title, text, className = '' }: TooltipProps) {
	const [open, setOpen] = useState(false);
	const rootRef = useRef<HTMLSpanElement>(null);

	useEffect(() => {
		if (!open) return;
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
	}, [open]);

	const stop = (e: React.SyntheticEvent): void => {
		e.stopPropagation();
		e.preventDefault();
	};

	const toggle = (e: React.SyntheticEvent): void => {
		stop(e);
		setOpen((v) => !v);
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
				i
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
