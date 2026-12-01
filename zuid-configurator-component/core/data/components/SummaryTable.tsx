import React from 'react';
import { TableCell, TableRow } from './TableCell';
import { useT } from '../../i18n';

export interface SummaryLine {
	id: string;
	label: string;
	value: string;
	/** Customer-facing name (CMS field-name when set). Used on the Shopify cart line. */
	displayValue?: string;
	price: number;
	/** Option group this row belongs to — used to jump back into the configurator. */
	groupId?: string;
	optionId?: string;
	multi?: boolean;
	locked?: boolean;
}

export interface SummaryTableProps {
	lines: SummaryLine[];
	total: number;
	totalLabel?: string;
	formatPrice?: (price: number) => string;
	showTotal?: boolean;
	/** Click a row to jump to that option group. */
	onLineClick?: (line: SummaryLine) => void;
	className?: string;
}

const defaultFormatPrice = (price: number): string =>
	`€${new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 0 }).format(price)}`;

export default function SummaryTable({
	lines,
	total,
	totalLabel,
	showTotal = true,
	formatPrice = defaultFormatPrice,
	onLineClick,
	className = '',
}: SummaryTableProps) {
	const t = useT();
	const totalText = totalLabel ?? t('grandTotal');
	const lastIndex = lines.length - 1;

	return (
		<div className={`cfg-root cfg-table cfg-table--summary ${className}`.trim()}>
			{lines.map((line, i) => {
				const divider = i === lastIndex;
				return (
					<TableRow
						key={line.id}
						interactive={!!onLineClick}
						onClick={onLineClick ? () => onLineClick(line) : undefined}
					>
						<TableCell variant="secondary" size="small" divider={divider}>
							{line.label}
						</TableCell>
						<TableCell variant="secondary" size="small" divider={divider}>
							{line.value}
						</TableCell>
						<TableCell size="small" align="right" divider={divider}>
							{formatPrice(Number(line.price) || 0)}
						</TableCell>
					</TableRow>
				);
			})}

			{showTotal && (
				<TableRow>
					<TableCell divider={false}>{totalText}</TableCell>
					<TableCell divider={false}>{''}</TableCell>
					<TableCell size="large" align="right" divider={false}>
						{formatPrice(total)}
					</TableCell>
				</TableRow>
			)}
		</div>
	);
}
