import React from 'react';
import Button from './Button';

/**
 * CheckoutNav — sticky bottom navigation bar (Figma 2267-13179).
 * Actions render through the shared <Button /> component.
 */

export interface CheckoutNavProps {
	price: number;
	subtext?: string;
	onPriceClick?: () => void;
	onPrevious?: () => void;
	previousLabel?: string;
	onNext?: () => void;
	nextLabel?: string;
	onAddToCart?: () => void;
	addToCartLabel?: string;
	primaryDisabled?: boolean;
	formatPrice?: (price: number) => string;
	className?: string;
}

const defaultFormatPrice = (price: number): string => `€${new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 0 }).format(price)}`;

export default function CheckoutNav({
	price,
	subtext,
	onPriceClick,
	onPrevious,
	previousLabel = 'Previous',
	onNext,
	nextLabel = 'Next',
	onAddToCart,
	addToCartLabel = 'Add to cart',
	primaryDisabled = false,
	formatPrice = defaultFormatPrice,
	className = '',
}: CheckoutNavProps) {
	const priceLabel = formatPrice(price);

	return (
		<nav className={`cfg-root cfg-checkoutnav ${className}`.trim()} aria-label="Checkout">
			<div className="cfg-checkoutnav__row">
				<div className="cfg-checkoutnav__summary">
					{onPriceClick ? (
						<button
							type="button"
							className="cfg-checkoutnav__price cfg-checkoutnav__price--button"
							onClick={onPriceClick}
							aria-haspopup="dialog"
						>
							{priceLabel}
						</button>
					) : (
						<p className="cfg-checkoutnav__price">{priceLabel}</p>
					)}
					{subtext && <p className="cfg-checkoutnav__subtext">{subtext}</p>}
				</div>

				<div className="cfg-checkoutnav__actions">
					{onPrevious && (
						<Button variant="secondary" kind="link" iconLeft onClick={onPrevious}>
							{previousLabel}
						</Button>
					)}

					{onAddToCart && (
						<Button iconRight onClick={onAddToCart} disabled={primaryDisabled}>
							{addToCartLabel}
						</Button>
					)}

					{onNext && (
						<Button iconRight onClick={onNext} disabled={primaryDisabled}>
							{nextLabel}
						</Button>
					)}
				</div>
			</div>
		</nav>
	);
}
