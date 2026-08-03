import React, { useState } from 'react';
import SummaryTable, { SummaryLine } from './SummaryTable';
import Button from './Button';
import InfoCard, { InfoCardProps } from './InfoCard';
import type { Money } from './ConfiguratorGroup';

/**
 * SummaryStep — the final tab: price breakdown, show/hide toggle,
 * quantity + product total, info cards.
 */

export interface SummaryStepProps {
	title: React.ReactNode;
	lines: SummaryLine[];
	total: number;
	/** Rows shown while the resume is collapsed. */
	collapsedRows?: number;
	money: Money;
	qty: number;
	onQtyChange: (qty: number) => void;
	maxQty?: number;
	cards?: InfoCardProps[];
	productTotalLabel?: string;
}

export default function SummaryStep({
	title,
	lines,
	total,
	collapsedRows = 3,
	money,
	qty,
	onQtyChange,
	maxQty = 5,
	cards = [],
	productTotalLabel = 'Product Total',
}: SummaryStepProps) {
	const [showResume, setShowResume] = useState(false);
	const visibleLines = showResume ? lines : lines.slice(0, collapsedRows);
	const collapsible = lines.length > collapsedRows;

	return (
		<div className="cfg-summary">
			<h2 className="cfg-summary__title">{title}</h2>

			<div className="cfg-summary-resume">
				<div className="cfg-summary__table">
					<SummaryTable lines={visibleLines} total={total} showTotal={showResume} formatPrice={money.euro} />
				</div>

				{collapsible && (
					<Button
						kind="link"
						className="cfg-summary__toggle"
						ariaExpanded={showResume}
						onClick={() => setShowResume((v) => !v)}
						iconLeft={
							<svg
								width="16"
								height="16"
								viewBox="0 0 16 16"
								fill="none"
								aria-hidden="true"
								style={{ transform: showResume ? 'none' : 'rotate(180deg)' }}
							>
								<path
									d="M3.333 10 8 5.333 12.667 10"
									stroke="currentColor"
									strokeWidth="1.6"
									strokeLinecap="round"
									strokeLinejoin="round"
								/>
							</svg>
						}
					>
						{showResume ? 'Hide full resume' : 'Show full resume'}
					</Button>
				)}

				<div className="cfg-summary__order">
					<label className="cfg-summary__qty">
						<span className="cfg-visually-hidden">Quantity</span>
						<select value={qty} onChange={(e) => onQtyChange(Number(e.target.value))}>
							{Array.from({ length: maxQty }, (_, i) => i + 1).map((n) => (
								<option key={n} value={n}>
									{String(n).padStart(2, '0')}
								</option>
							))}
						</select>
					</label>
					<div className="cfg-summary__product-total">
						<span>{productTotalLabel}</span>
						<strong>{money.euro(total * qty)}</strong>
					</div>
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
