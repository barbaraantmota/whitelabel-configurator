import React, { useMemo, useState } from 'react';
import Button from './Button';
import Option, { OptionData, OptionType, OptionVariant, OptionDirection, OptionAlign } from './Option';
import ColorSwatch from './ColorSwatch';
import { useT } from '../../i18n';

/**
 * OptionGroup — radio/checkbox option selector for the configurator.
 *
 * Converted from Figma node 2209-3600, refactored to render the
 * shared <Option /> component (Figma set 2183-3008).
 *
 * Styles live in configurator.css — import it once at your entry point:
 *   import "./configurator.css";
 *
 * Selection is controlled by the parent:
 *   type="radio"    → `value` is a single option id
 *   type="checkbox" → `value` is an array of option ids
 */

export type OptionGroupLayout = 'row' | 'grid-2' | 'grid-3' | 'max';

interface BaseProps {
	title?: string;
	/** Rendered right of the title, e.g. selected colour name + price chip. */
	headingAccessory?: React.ReactNode;
	/** Muted subtitle under the title (e.g. cockpit sizing explanation). */
	subtitle?: string;
	options: OptionData[];
	/** Figma OptionGroup variants: Row / Grid — Col 2 / Grid — Col 3 */
	layout?: OptionGroupLayout;
	/** Card renderer: Option variants, or "swatch" for ColorSwatch options
      laid out 7 per row (.cfg-optgroup__list--swatch). */
	optionVariant?: OptionVariant | 'swatch';
	optionDirection?: OptionDirection;
	optionAlign?: OptionAlign;
	/** Show only N options until expanded; omit to show all. */
	collapsedCount?: number;
	/** Required group: renders an asterisk after the title. */
	required?: boolean;
	helpText?: string;
	helpLinkLabel?: string;
	helpLinkHref?: string;
	/** When set, the help link becomes a button calling this (e.g. open a guide modal). */
	onHelpLinkClick?: () => void;
	formatPrice?: (price: number | undefined) => string;
	className?: string;
}

interface RadioGroupProps extends BaseProps {
	type?: 'radio';
	value: string | null;
	onChange: (id: string, option: OptionData) => void;
}

interface CheckboxGroupProps extends BaseProps {
	type: 'checkbox';
	value: string[];
	onChange: (ids: string[], toggled: OptionData) => void;
}

export type OptionGroupProps = RadioGroupProps | CheckboxGroupProps;

export default function OptionGroup(props: OptionGroupProps) {
	const {
		title,
		headingAccessory,
		subtitle,
		options,
		layout = 'row',
		optionVariant = 'default',
		optionDirection,
		optionAlign = 'left',
		collapsedCount,
		required = false,
		helpText,
		helpLinkLabel,
		helpLinkHref,
		onHelpLinkClick,
		formatPrice,
		className = '',
	} = props;
	const t = useT();

	const type: OptionType = props.type === 'checkbox' ? 'checkbox' : 'radio';

	const [expanded, setExpanded] = useState(false);

	const collapsible = typeof collapsedCount === 'number' && options.length > collapsedCount;

	const visibleOptions = useMemo(() => {
		if (!collapsible || expanded) return options;
		return options.slice(0, collapsedCount);
	}, [options, collapsible, expanded, collapsedCount]);

	const groupId = useMemo(() => `optgroup-${Math.random().toString(36).slice(2, 8)}`, []);

	const isSwatch = optionVariant === 'swatch';

	// Row layout uses horizontal cards by default (matching the Figma variants);
	// grid layouts use vertical cards. Overridable via optionDirection.
	const direction: OptionDirection = optionDirection ?? (layout === 'row' ? 'horizontal' : 'vertical');

	const checkboxValue = props.type === 'checkbox' && Array.isArray(props.value) ? props.value : [];
	const isSelected = (id: string): boolean => (props.type === 'checkbox' ? checkboxValue.includes(id) : props.value === id);

	const handleSelect = (opt: OptionData): void => {
		if (opt.disabled) return;
		if (props.type === 'checkbox') {
			if (opt.mandatory && checkboxValue.includes(opt.id)) return;
			const next = checkboxValue.includes(opt.id) ? checkboxValue.filter((v) => v !== opt.id) : [...checkboxValue, opt.id];
			const locked = options.filter((o) => o.mandatory).map((o) => o.id);
			props.onChange([...new Set([...next, ...locked])], opt);
		} else {
			const locked = options.find((o) => o.mandatory);
			if (locked && locked.id !== opt.id) return;
			if (opt.mandatory && props.value === opt.id) return;
			props.onChange(opt.id, opt);
		}
	};

	return (
		<fieldset
			className={`cfg-root cfg-optgroup cfg-optgroup--${layout} ${className}`.trim()}
			role={type === 'checkbox' ? 'group' : 'radiogroup'}
			aria-labelledby={title ? `${groupId}-title` : undefined}
		>
			{title && (
				<div className="cfg-optgroup__heading">
					<div className="cfg-optgroup__heading-text">
						<legend id={`${groupId}-title`} className="cfg-optgroup__title">
							{title}
							{required && (
								<span className="cfg-optgroup__required" aria-hidden="true">
									*
								</span>
							)}
						</legend>
						{subtitle && <p className="cfg-optgroup__subtitle">{subtitle}</p>}
						{headingAccessory && <div className="cfg-optgroup__heading-accessory">{headingAccessory}</div>}
					</div>
				</div>
			)}

			<div className={'cfg-optgroup__list' + (isSwatch ? ' cfg-optgroup__list--swatch' : '')}>
				{visibleOptions.map((opt) =>
					isSwatch ? (
						<ColorSwatch
							key={opt.id}
							type={type}
							color={opt.color ?? 'var(--background-secondary)'}
							color2={opt.color2}
							name={opt.label}
							selected={isSelected(opt.id)}
							disabled={opt.disabled}
							locked={!!opt.mandatory}
							onSelect={() => handleSelect(opt)}
						/>
					) : (
						<Option
							key={opt.id}
							type={type}
							variant={optionVariant as OptionVariant}
							direction={direction}
							align={optionAlign}
							selected={isSelected(opt.id)}
							label={opt.label}
							fieldName={opt.fieldName}
							sublabel={opt.sublabel}
							price={opt.price}
							imageAlt={opt.imageAlt}
							innerImage={opt.innerImage}
							badge={opt.badge}
							tags={opt.tags}
							helpText={opt.helpText}
							disabled={opt.disabled}
							locked={!!opt.mandatory}
							formatPrice={formatPrice}
							onSelect={() => handleSelect(opt)}
						/>
					),
				)}
			</div>

			{collapsible && (
				<Button
					kind="link"
					className="cfg-optgroup__toggle"
					ariaExpanded={expanded}
					onClick={() => setExpanded((v) => !v)}
					iconLeft={
						<svg
							className="cfg-optgroup__toggle-icon"
							width="16"
							height="16"
							viewBox="0 0 16 16"
							fill="none"
							aria-hidden="true"
							style={{ transform: expanded ? 'rotate(45deg)' : 'none' }}
						>
							<path d="M8 3.333v9.334M3.333 8h9.334" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
						</svg>
					}
				>
					{expanded ? t('showFewerOptions') : t('seeAllOptions')}
				</Button>
			)}

			{(collapsible || helpText || helpLinkLabel) && <hr className="cfg-optgroup__divider" />}

			{(helpText || helpLinkLabel) && (
				<p className="cfg-optgroup__help">
					{helpText ? <>{helpText}{' '}</> : null}
					{helpLinkLabel && onHelpLinkClick ? (
						<button type="button" className="cfg-optgroup__help-link" onClick={onHelpLinkClick}>
							{helpLinkLabel}
						</button>
					) : (
						helpLinkLabel && (
							<a className="cfg-optgroup__help-link" href={helpLinkHref || '#'}>
								{helpLinkLabel}
							</a>
						)
					)}
				</p>
			)}
		</fieldset>
	);
}
