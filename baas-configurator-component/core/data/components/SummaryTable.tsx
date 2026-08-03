import React from 'react';
import { TableCell, TableRow } from './TableCell';
export interface SummaryLine {
	id: string;
	label: string;
	value: string;
	price: number;
}

export interface SummaryTableProps {
	lines: SummaryLine[];
	total: number;
	totalLabel?: string;
	formatPrice?: (price: number) => string;
	showTotal?: boolean;
	onLineClick?: (line: SummaryLine) => void;
	className?: string;
}

const defaultFormatPrice = (price: number): string => `€${new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 0 }).format(price)}`;

export default function SummaryTable({
	lines,
	total,
	totalLabel = 'Total amount',
	showTotal = true,
	formatPrice = defaultFormatPrice,
	onLineClick,
	className = '',
}: SummaryTableProps) {
	const lastIndex = lines.length - 1;

	return (
		<div className={`cfg-root cfg-table cfg-table--summary ${className}`.trim()}>
			{lines.map((line, i) => {
				const divider = i === lastIndex;
				return (
					<TableRow key={line.id} interactive={!!onLineClick} onClick={onLineClick ? () => onLineClick(line) : undefined}>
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

			{showTotal && (
				<TableRow>
					<TableCell divider={false}>{totalLabel}</TableCell>
					<TableCell divider={false}>{''}</TableCell>
					<TableCell size="large" align="right" divider={false}>
						{formatPrice(total)}
					</TableCell>
				</TableRow>
			)}
		</div>
	);
}
