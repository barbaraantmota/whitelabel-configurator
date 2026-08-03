import React, { useState } from 'react';
import Modal from './Modal';
import Input from './Input';
import Button from './Button';

export interface LeaseModalProps {
	open: boolean;
	onClose: () => void;
	/** Worker endpoint that stores the application (POST JSON). */
	submitUrl: string;
	/** Share URL of the current build — sent along with the application. */
	buildUrl: string;
	model?: string;
	total?: number;
	countries?: string[];
}

const EMPTY = {
	firstName: '',
	lastName: '',
	email: '',
	phone: '',
	dateOfBirth: '',
	street: '',
	houseNumber: '',
	postcode: '',
	place: '',
	land: '',
};

type FormState = typeof EMPTY;
type Status = 'idle' | 'sending' | 'sent' | 'error';

export default function LeaseModal({
	open,
	onClose,
	submitUrl,
	buildUrl,
	model,
	total,
	countries = ['Netherlands', 'Belgium', 'Germany', 'Other'],
}: LeaseModalProps) {
	const [form, setForm] = useState<FormState>(EMPTY);
	const [status, setStatus] = useState<Status>('idle');

	const set = (key: keyof FormState) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

	const complete = Object.values(form).every((v) => v.trim() !== '');

	const submit = (): void => {
		if (!complete || status === 'sending') return;
		setStatus('sending');
		fetch(submitUrl, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ ...form, buildUrl, model, total }),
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
			setForm(EMPTY);
			setStatus('idle');
		} else if (status === 'error') {
			setStatus('idle');
		}
	};

	return (
		<Modal open={open} onClose={close} ariaLabel="Lease application">
			<div className="cfg-modal__content">
				<div className="cfg-modal__header">
					<p className="cfg-modal__title">Lease application</p>
					<p className="cfg-modal__subtitle">Your current custom-built bike is sent along with the lease application.</p>
				</div>
			</div>

			{status === 'sent' ? (
				<div className="cfg-modal__content">
					<p className="cfg-lease__success">Thank you — your lease application has been received. We&rsquo;ll be in touch shortly.</p>
				</div>
			) : (
				<>
					<div className="cfg-lease__form">
						<div className="cfg-lease__row">
							<Input label="First Name" required value={form.firstName} onChange={set('firstName')} autoComplete="given-name" />
							<Input label="Last Name" required value={form.lastName} onChange={set('lastName')} autoComplete="family-name" />
						</div>
						<Input label="Email" type="email" required value={form.email} onChange={set('email')} autoComplete="email" />
						<div className="cfg-lease__row">
							<Input label="Phone number" type="tel" required value={form.phone} onChange={set('phone')} autoComplete="tel" />
							<Input label="Date of birth" type="date" required value={form.dateOfBirth} onChange={set('dateOfBirth')} />
						</div>
						<div className="cfg-lease__row">
							<Input label="Street" required value={form.street} onChange={set('street')} autoComplete="address-line1" />
							<Input label="House number" required value={form.houseNumber} onChange={set('houseNumber')} />
						</div>
						<div className="cfg-lease__row">
							<Input label="Postcode" required value={form.postcode} onChange={set('postcode')} autoComplete="postal-code" />
							<Input label="Place" required value={form.place} onChange={set('place')} autoComplete="address-level2" />
						</div>
						<Input label="Land" type="select" required value={form.land} onChange={set('land')} options={countries} />
					</div>

					{status === 'error' && <p className="cfg-lease__error">Something went wrong sending your application. Please try again.</p>}
					<div>
						<Button iconRight onClick={submit} disabled={!complete || status === 'sending'}>
							{status === 'sending' ? 'Sending…' : 'Send request'}
						</Button>
					</div>
				</>
			)}
		</Modal>
	);
}
