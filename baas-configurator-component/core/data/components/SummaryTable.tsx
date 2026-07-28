import React from 'react';
import { TableCell, TableRow } from './TableCell';

/**
 * SummaryTable — full configuration overview with per-line prices and total.
 * Composed exclusively from TableRow / TableCell instances.
 * Styles live in configurator.css (.cfg-table--summary).
 */

export interface SummaryLine {
	id: string;
	label: string; // e.g. "Groupset"
	value: string; // e.g. "SRAM Rival AXS 2x12"
	price: number;
}

export interface SummaryTableProps {
	lines: SummaryLine[];
	total: number;
	totalLabel?: string;
	formatPrice?: (price: number) => string;
	className?: string;
}

const defaultFormatPrice = (price: number): string => `€${new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 0 }).format(price)}`;

export default function SummaryTable({
	lines,
	total,
	totalLabel = 'Total amount',
	formatPrice = defaultFormatPrice,
	className = '',
}: SummaryTableProps) {
	const lastIndex = lines.length - 1;

	return (
		<div className={`cfg-root cfg-table cfg-table--summary ${className}`.trim()}>
			{lines.map((line, i) => {
				const divider = i === lastIndex; // divider only before the total
				return (
					<TableRow key={line.id}>
						<TableCell variant="secondary" size="small" divider={divider}>
							{line.label}
						</TableCell>
						<TableCell variant="secondary" size="small" divider={divider}>
							{line.value}
						</TableCell>
						<TableCell size="small" align="right" divider={divider}>
							{formatPrice(line.price)}
						</TableCell>
					</TableRow>
				);
			})}

			<TableRow>
				<TableCell divider={false}>{totalLabel}</TableCell>
				<TableCell divider={false}>{''}</TableCell>
				<TableCell size="large" align="right" divider={false}>
					{formatPrice(total)}
				</TableCell>
			</TableRow>
		</div>
	);
}
