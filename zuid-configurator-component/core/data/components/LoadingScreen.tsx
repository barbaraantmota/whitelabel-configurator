import React from 'react';

/**
 * LoadingScreen — full-viewport blank state with a small pulsing logo,
 * shown while the configurator fetches /config (including CMS copy).
 */

export interface LoadingScreenProps {
	/** Logo image URL. Falls back to a neutral pulsing dot when absent. */
	logoUrl?: string;
	/** Accessible label announced to screen readers. */
	label?: string;
	className?: string;
}

export default function LoadingScreen({ logoUrl, label, className = '' }: LoadingScreenProps) {
	return (
		<div className={`cfg-root cfg-loading ${className}`.trim()} role="status" aria-live="polite" aria-busy="true" aria-label={label}>
			{logoUrl ? <img className="cfg-loading__logo" src={logoUrl} alt="" /> : <span className="cfg-loading__dot" aria-hidden="true" />}
		</div>
	);
}
