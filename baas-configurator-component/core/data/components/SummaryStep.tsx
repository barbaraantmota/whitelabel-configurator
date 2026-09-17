import React from 'react';
import SummaryTable, { SummaryLine } from './SummaryTable';
import InfoCard, { InfoCardProps } from './InfoCard';
import type { Money } from './ConfiguratorGroup';
import { useT } from '../../i18n';

/**
 * SummaryStep — the final tab: full price breakdown, quantity + product total, info cards.
 */

export interface SummaryStepProps {
	title: React.ReactNode;
	lines: SummaryLine[];
	total: number;
	money: Money;
	qty: number;
	onQtyChange: (qty: number) => void;
	maxQty?: number;
	cards?: InfoCardProps[];
	productTotalLabel?: string;
	/** When set, the resume table is replaced by this text. */
	purchaseDescription?: string;
	/** Product photo for essentials (CMS Build Types `image`). */
	image?: string;
	imageAlt?: string;
	onLineClick?: (line: SummaryLine) => void;
}

export default function SummaryStep({
	title,
	lines,
	total,
	money,
	qty,
	onQtyChange,
	maxQty = 5,
	cards = [],
	productTotalLabel,
	purchaseDescription,
	image,
	imageAlt,
	onLineClick,
}: SummaryStepProps) {
	const t = useT();
	const hasPurchaseDescription = Boolean(purchaseDescription && purchaseDescription.trim().length > 0);

	return (
		<div className="cfg-summary">
			<h2 className="cfg-summary__title">{title}</h2>

			{image ? (
				<div className="cfg-summary__image">
					<img src={image} alt={imageAlt || ''} />
				</div>
			) : null}

			{hasPurchaseDescription ? (
				<div className="cfg-summary__purchase-desc" dangerouslySetInnerHTML={{ __html: purchaseDescription! }} />
			) : (
				<div className="cfg-summary__table">
					<SummaryTable lines={lines} total={total} formatPrice={money.euro} onLineClick={onLineClick} />
				</div>
			)}

			<div className="cfg-summary__order">
				<label className="cfg-summary__qty">
					<span className="cfg-visually-hidden">{t('quantity')}</span>
					<select value={qty} onChange={(e) => onQtyChange(Number(e.target.value))}>
						{Array.from({ length: maxQty }, (_, i) => i + 1).map((n) => (
							<option key={n} value={n}>
								{String(n).padStart(2, '0')}
							</option>
						))}
					</select>
				</label>
				<div className="cfg-summary__product-total">
					<span>{productTotalLabel ?? t('productTotal')}</span>
					<strong>{money.euro(total * qty)}</strong>
				</div>
			</div>

			{cards.length > 0 && (
				<>
					<hr className="cfg-summary__divider" />
					<div className="cfg-summary__cards">
						{cards.map((c) => (
							<InfoCard key={c.title} {...c} />
						))}
					</div>
				</>
			)}
		</div>
	);
}
