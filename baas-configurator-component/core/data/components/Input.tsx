import React, { useId } from 'react';

/**
 * Input — labelled form field (Figma 2518-11613 input set).
 * type: text | email | tel | date | select (pass `options`).
 */

export interface InputProps {
	label: string;
	value: string;
	onChange: (value: string) => void;
	type?: 'text' | 'email' | 'tel' | 'date' | 'select';
	options?: string[];
	required?: boolean;
	placeholder?: string;
	autoComplete?: string;
	className?: string;
}

export default function Input({
	label,
	value,
	onChange,
	type = 'text',
	options = [],
	required = false,
	placeholder,
	autoComplete,
	className = '',
}: InputProps) {
	const id = useId();

	return (
		<label className={`cfg-field ${className}`.trim()} htmlFor={id}>
			<span className="cfg-field__label">
				{label}
				{required && (
					<span className="cfg-field__required" aria-hidden="true">
						*
					</span>
				)}
			</span>
			{type === 'select' ? (
				<select id={id} className="cfg-field__input" value={value} required={required} onChange={(e) => onChange(e.target.value)}>
					<option value="" disabled hidden>
						{placeholder ?? ''}
					</option>
					{options.map((o) => (
						<option key={o} value={o}>
							{o}
						</option>
					))}
				</select>
			) : (
				<input
					id={id}
					className="cfg-field__input"
					type={type}
					value={value}
					required={required}
					placeholder={placeholder}
					autoComplete={autoComplete}
					onChange={(e) => onChange(e.target.value)}
				/>
			)}
		</label>
	);
}
