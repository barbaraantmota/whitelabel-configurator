import React from 'react';
import { TableCell, TableRow } from './TableCell';

export interface ComparisonRow {
	id: string;
	name: string;
	value1?: string;
	value2?: string;
}

export interface ComparisonTableProps {
	columns: [string, string, string];
	rows: ComparisonRow[];
	className?: string;
}

export default function ComparisonTable({ columns, rows, className = '' }: ComparisonTableProps) {
	return (
		<div className={`cfg-root cfg-table cfg-table--compare ${className}`.trim()}>
			<TableRow>
				{columns.map((c, i) => (
					<TableCell key={i} variant="header">
						{c}
					</TableCell>
				))}
			</TableRow>
			{rows.map((r) => (
				<TableRow key={r.id}>
					<TableCell>{r.name}</TableCell>
					<TableCell>{r.value1 ?? ''}</TableCell>
					<TableCell>{r.value2 ?? ''}</TableCell>
				</TableRow>
			))}
		</div>
	);
}
