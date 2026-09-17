import React, { useState } from 'react';
import Button from './Button';
import Modal from './Modal';
import { TableCell, TableRow } from './TableCell';
import { useLocale, useT } from '../../i18n';
import { monthlyLease } from '../lease';

export interface CheckoutNavProps {
	price: number;
	subtext?: string;
	onPriceClick?: () => void;
	onPrevious?: () => void;
	previousLabel?: string;
	onNext?: () => void;
	nextLabel?: string;
	onAddToCart?: () => void;
	addToCartHref?: string;
	addToCartLabel?: string;
	/** Lease CTA — shown next to Buy on the summary step. */
	onLease?: () => void;
	leaseHref?: string;
	leaseLabel?: string;
	primaryDisabled?: boolean;
	/** Hover hint while blocked, e.g. "Please fill in the Frame sizes". */
	primaryBlockedHint?: string;
	/** Click while blocked → jump to the first missing required group. */
	onPrimaryBlockedClick?: () => void;
	formatPrice?: (price: number) => string;
	className?: string;
}

const defaultFormatPrice = (price: number): string => `€${new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 0 }).format(price)}`;

function formatMonthly(amount: number, locale: string): string {
	return new Intl.NumberFormat(locale, {
		style: 'currency',
		currency: 'EUR',
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	}).format(amount);
}

function ChevronDown() {
	return (
		<svg className="cfg-checkoutnav__chevron" width="16" height="16" viewBox="0 0 22 22" fill="none" aria-hidden="true">
			<path d="M4.583 8.25 11 14.667 17.417 8.25" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
		</svg>
	);
}

export default function CheckoutNav({
	price,
	onPriceClick,
	onPrevious,
	previousLabel,
	onNext,
	nextLabel,
	onAddToCart,
	addToCartHref,
	addToCartLabel,
	onLease,
	leaseHref,
	leaseLabel,
	primaryDisabled = false,
	primaryBlockedHint,
	onPrimaryBlockedClick,
	formatPrice = defaultFormatPrice,
	className = '',
}: CheckoutNavProps) {
	const t = useT();
	const locale = useLocale();
	const [leaseOpen, setLeaseOpen] = useState(false);
	const totalLabel = formatPrice(price);
	const monthly = monthlyLease(price);
	const monthlyLabel = `${formatMonthly(monthly, locale)} ${t('perMonth')}`;
	const next = nextLabel ?? t('next');
	const buy = addToCartLabel ?? t('buy');
	const lease = leaseLabel ?? t('lease');
	const leaseDetails: [string, string][] = [
		[t('leaseTerm'), t('leaseTermValue')],
		[t('leaseTheft'), t('leaseIncluded')],
		[t('leaseDamage'), t('leaseIncluded')],
		[t('leaseCarbon'), t('leaseIncluded')],
	];

	return (
		<nav className={`cfg-root cfg-checkoutnav ${className}`.trim()} aria-label={t('checkoutAria')}>
			<div className="cfg-checkoutnav__row">
				<div className="cfg-checkoutnav__summary">
					{onPriceClick ? (
						<button
							type="button"
							className="cfg-checkoutnav__price cfg-checkoutnav__price--button"
							onClick={onPriceClick}
							aria-haspopup="dialog"
						>
							{totalLabel}
						</button>
					) : (
						<div className="cfg-checkoutnav__price">
							<span className="cfg-checkoutnav__subtext"> {t('totalPrice')}</span>
							{totalLabel}
						</div>
					)}
					<button
						type="button"
						className="cfg-checkoutnav__price"
						onClick={() => setLeaseOpen(true)}
						aria-haspopup="dialog"
						aria-expanded={leaseOpen}
					>
						<span className="cfg-checkoutnav__subtext"> {t('leaseFrom')}</span>
						<div>
							{monthlyLabel}* <ChevronDown />
						</div>
					</button>
				</div>

				<div className="cfg-checkoutnav__actions">
					{onPrevious && (
						<Button variant="secondary" kind="link" iconLeft ariaLabel={t('previous')} title={t('previous')} onClick={onPrevious} />
					)}
					{(onLease || leaseHref) &&
						(primaryDisabled && onPrimaryBlockedClick ? (
							<Button className="cfg-checkoutnav__lease-btn" ariaDisabled title={primaryBlockedHint} onClick={onPrimaryBlockedClick}>
								{lease}
							</Button>
						) : (
							<Button
								className="cfg-checkoutnav__lease-btn"
								href={leaseHref}
								onClick={(event) => {
									if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
									event.preventDefault();
									if (onLease) onLease();
									else if (leaseHref && typeof window !== 'undefined') window.location.assign(leaseHref);
								}}
								disabled={primaryDisabled}
							>
								{lease}
							</Button>
						))}
					{(onAddToCart || addToCartHref) &&
						(primaryDisabled && onPrimaryBlockedClick ? (
							<Button ariaDisabled title={primaryBlockedHint} onClick={onPrimaryBlockedClick}>
								{buy}
							</Button>
						) : (
							<Button
								href={addToCartHref}
								onClick={(event) => {
									if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
									if (!onAddToCart) return;
									event.preventDefault();
									onAddToCart();
								}}
								disabled={primaryDisabled}
							>
								{buy}
							</Button>
						))}

					{(onNext || (primaryDisabled && onPrimaryBlockedClick)) &&
						(primaryDisabled && onPrimaryBlockedClick ? (
							<Button iconRight ariaDisabled title={primaryBlockedHint} onClick={onPrimaryBlockedClick}>
								{next}
							</Button>
						) : (
							<Button iconRight onClick={onNext} disabled={primaryDisabled}>
								{next}
							</Button>
						))}
				</div>
			</div>

			<Modal open={leaseOpen} onClose={() => setLeaseOpen(false)} ariaLabel={t('leaseInfoAria')} className="cfg-leaseinfo">
				<div className="cfg-leaseinfo__stats">
					<div className="cfg-leaseinfo__stat">
						<p className="cfg-leaseinfo__kicker">{t('leasePrivate')}</p>
						<p className="cfg-leaseinfo__value">{monthlyLabel}</p>
					</div>
					<div className="cfg-leaseinfo__stat">
						<p className="cfg-leaseinfo__kicker">{t('leaseTotalBike')}</p>
						<p className="cfg-leaseinfo__value">{totalLabel}</p>
					</div>
				</div>
				<hr className="cfg-leaseinfo__rule" />
				<div className="cfg-table cfg-table--plain">
					{leaseDetails.map(([label, value]) => (
						<TableRow key={label}>
							<TableCell divider={false}>{label}</TableCell>
							<TableCell divider={false} align="right">
								{value}
							</TableCell>
						</TableRow>
					))}
				</div>
				<p className="cfg-leaseinfo__note">{t('leaseNote')}</p>
			</Modal>
		</nav>
	);
}
