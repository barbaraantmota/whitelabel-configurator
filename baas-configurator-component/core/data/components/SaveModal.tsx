import React, { useState } from 'react';
import Modal from './Modal';
import Input from './Input';
import Button from './Button';
import { useT } from '../../i18n';

/**
 * SaveModal — email-capture form for saving the current build.
 * Posts to the worker's /save endpoint, which stores the submission as a
 * Webflow CMS item (email + build URL + consent); the email itself is sent
 * by whatever automation watches that collection.
 */

export interface SaveModalProps {
	open: boolean;
	onClose: () => void;
	/** Worker endpoint that stores the save request (POST JSON). */
	submitUrl: string;
	/** Share URL of the current build. */
	buildUrl: string;
	model?: string;
	total?: number;
}

type Status = 'idle' | 'sending' | 'sent' | 'error';

export default function SaveModal({ open, onClose, submitUrl, buildUrl, model, total }: SaveModalProps) {
	const t = useT();
	const [email, setEmail] = useState('');
	const [consent, setConsent] = useState(false);
	const [status, setStatus] = useState<Status>('idle');

	const valid = /.+@.+\..+/.test(email.trim()) && consent;

	const submit = (): void => {
		if (!valid || status === 'sending') return;
		setStatus('sending');
		fetch(submitUrl, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ email: email.trim(), consent, buildUrl, model, total }),
		})
			.then((r) => {
				if (!r.ok) throw new Error(String(r.status));
				setStatus('sent');
			})
			.catch(() => setStatus('error'));
	};

	const close = (): void => {
		onClose();
		if (status === 'sent') {
			setEmail('');
			setConsent(false);
			setStatus('idle');
		} else if (status === 'error') {
			setStatus('idle');
		}
	};

	return (
		<Modal open={open} onClose={close} ariaLabel={t('saveAria')}>
			<div className="cfg-modal__content">
				<div className="cfg-modal__header">
					<p className="cfg-modal__title">{t('saveTitle')}</p>
					<p className="cfg-modal__subtitle">{t('saveSubtitle')}</p>
				</div>
			</div>

			{status === 'sent' ? (
				<div className="cfg-modal__content">
					<p className="cfg-lease__success">{t('saveSuccess', { email: email.trim() })}</p>
				</div>
			) : (
				<>
					<div className="cfg-lease__form">
						<Input label={t('emailLabel')} type="email" required value={email} onChange={setEmail} autoComplete="email" placeholder="" />
						<label className="cfg-checkfield">
							<input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
							<span>{t('saveConsent')}</span>
						</label>
					</div>

					{status === 'error' && <p className="cfg-lease__error">{t('saveError')}</p>}

					<Button iconRight onClick={submit} disabled={!valid || status === 'sending'}>
						{status === 'sending' ? t('saving') : t('saveSubmit')}
					</Button>
				</>
			)}
		</Modal>
	);
}
