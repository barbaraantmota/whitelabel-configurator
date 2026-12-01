import React, { useEffect } from 'react';

/**
 * Modal — generic dialog shell: overlay, card, close button, Escape and
 * outside-click to close. Content comes as children (title + body helpers
 * included). ShareModal predates this shell; new modals should use it.
 */

export interface ModalProps {
	open: boolean;
	onClose: () => void;
	ariaLabel: string;
	children: React.ReactNode;
	className?: string;
}

function CloseIcon() {
	return (
		<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
			<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
		</svg>
	);
}

export default function Modal({ open, onClose, ariaLabel, children, className = '' }: ModalProps) {
	useEffect(() => {
		if (!open) return;
		const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
		document.addEventListener('keydown', onKey);
		return () => document.removeEventListener('keydown', onKey);
	}, [open, onClose]);

	if (!open) return null;

	return (
		<div
			className="cfg-root cfg-modal"
			role="dialog"
			aria-modal="true"
			aria-label={ariaLabel}
			onClick={(e) => e.target === e.currentTarget && onClose()}
		>
			<div className={`cfg-modal__card ${className}`.trim()}>
				<button type="button" className="cfg-modal__close" aria-label="Close" onClick={onClose}>
					<CloseIcon />
				</button>
				{children}
			</div>
		</div>
	);
}
