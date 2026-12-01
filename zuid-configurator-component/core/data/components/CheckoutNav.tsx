import React from 'react';
import Button from './Button';
import { useT } from '../../i18n';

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
	primaryDisabled?: boolean;
	/** Hover hint while the primary action is blocked. */
	primaryBlockedHint?: string;
	/** Click while blocked → jump to the first missing required group. */
	onPrimaryBlockedClick?: () => void;
	formatPrice?: (price: number) => string;
	className?: string;
}

const defaultFormatPrice = (price: number): string => `€${new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 0 }).format(price)}`;

export default function CheckoutNav({
	price,
	onPriceClick,
	onPrevious,
	onNext,
	nextLabel,
	onAddToCart,
	addToCartHref,
	addToCartLabel,
	primaryDisabled = false,
	primaryBlockedHint,
	onPrimaryBlockedClick,
	formatPrice = defaultFormatPrice,
	className = '',
}: CheckoutNavProps) {
	const t = useT();
	const totalLabel = formatPrice(price);
	const next = nextLabel ?? t('next');
	const buy = addToCartLabel ?? t('buy');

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
				</div>

				<div className="cfg-checkoutnav__actions">
					{onPrevious && (
						<Button variant="secondary" kind="link" iconLeft ariaLabel={t('previous')} title={t('previous')} onClick={onPrevious} />
					)}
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
		</nav>
	);
}
