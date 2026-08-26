import React from 'react';
import { useT } from '../../i18n';

/**
 * LoadingScreen — full-viewport blank state with a small pulsing logo,
 * shown while the configurator fetches /config.
 *
 * The logo comes from the brand theme (`logo` key) or the `logoUrl` prop;
 * with neither, a neutral pulsing dot keeps the rhythm so the screen is
 * never just blank.
 */

export interface LoadingScreenProps {
	/** Logo image URL. Falls back to a neutral pulsing dot when absent. */
	logoUrl?: string;
	/** Accessible label announced to screen readers. */
	label?: string;
	className?: string;
}

export default function LoadingScreen({ logoUrl, label, className = '' }: LoadingScreenProps) {
	const t = useT();
	const status = label ?? t('loading');
	return (
		<div className={`cfg-root cfg-loading ${className}`.trim()} role="status" aria-live="polite" aria-label={status}>
			{logoUrl ? <img className="cfg-loading__logo" src={logoUrl} alt="" /> : <span className="cfg-loading__dot" aria-hidden="true" />}
		</div>
	);
}
