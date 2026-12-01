import React from 'react';
import Badge from './Badge';
import Tooltip from './Tooltip';

/**
 * Option — configurator option card.
 *
 * Converted from Figma component set 2183-3008.
 * Mirrors the Figma property axes 1:1 as union types.
 *
 * Styles live in configurator.css — import it once at your entry point:
 *   import "./configurator.css";
 *
 * Selection semantics:
 *   type="radio"    → selection shown by border only (no indicator), parent
 *                     enforces single-select
 *   type="checkbox" → 20px check indicator rendered, parent toggles multi-select
 */

export type OptionStatus = 'default' | 'selected';
export type OptionVariant = 'default' | 'image';
export type OptionType = 'radio' | 'checkbox';
export type OptionDirection = 'vertical' | 'horizontal';
export type OptionAlign = 'left' | 'center';

/** Shape of one option as returned by the Worker JSON. */
export interface OptionData {
	id: string;
	label: string;
	/** CMS PlainText "field-name" — shown in option UI instead of name when set. */
	fieldName?: string;
	sublabel?: string;
	price?: number;
	image?: string;
	imageAlt?: string;
	innerImage?: string;
	color?: string;
	/** Second swatch colour — diagonal 50/50 split on ColorSwatch when set. */
	color2?: string;
	/** Optional accent badge, e.g. "Best seller". */
	badge?: string;
	/** Muted tag chips from the CMS Tags collection, e.g. ["Ideal for beginners"]. */
	tags?: (string | { label: string; icon?: string })[];
	/** Per-option help text (CMS field help-text) — shows the info-dot tooltip on the image. */
	helpText?: string;
	disabled?: boolean;
	/** CMS Mandatory switch: stays selected; cannot be toggled off. */
	mandatory?: boolean;
	/** CMS Number field "order" — smallest first; empty falls back to price. */
	order?: number;
	/** Frame colour → color-categories collection reference. */
	category?: string;
	categoryLabel?: string;
	categorySpec?: string;
	categoryOrder?: number;
}

export interface OptionProps {
	/** Controlled selection state. */
	selected?: boolean;
	/** Figma-style alias for `selected`; takes precedence when set. */
	status?: OptionStatus;
	variant?: OptionVariant;
	type?: OptionType;
	direction?: OptionDirection;
	align?: OptionAlign;
	label: string;
	/** CMS field-name; when set, replaces `label` in `.cfg-option__name`. */
	fieldName?: string;
	sublabel?: string;
	price?: number;
	/** URL for the 64px thumb (variant="image"). */
	image?: string;
	imageAlt?: string;
	innerImage?: string;
	/** Help text — renders the info-dot tooltip over the thumb when set. */
	helpText?: string;
	/** Optional accent badge chip rendered next to the price, e.g. "Best seller". */
	badge?: string;
	/** Muted tag chips rendered next to the price, e.g. ["Ideal for beginners"]. */
	tags?: (string | { label: string; icon?: string })[];
	disabled?: boolean;
	/** Mandatory CMS switch: selected and cannot be toggled off. */
	locked?: boolean;
	/** Parent decides select vs toggle semantics. */
	onSelect?: () => void;
	formatPrice?: (price: number | undefined) => string;
	className?: string;
}

const defaultFormatPrice = (price: number | undefined): string => {
	const n = Number(price) || 0;
	const formatted = new Intl.NumberFormat('nl-NL', {
		maximumFractionDigits: 0,
	}).format(Math.abs(n));
	if (n > 0) return `+ € ${formatted}`;
	if (n < 0) return `− € ${formatted}`;
	return '€ 0';
};

function CheckIndicator({ checked }: { checked: boolean }) {
	return checked ? (
		<svg className="cfg-option__check cfg-option__check--on" width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
			<rect width="20" height="20" rx="5" fill="currentColor" />
			<path d="M5.5 10.2l3 3 6-6.4" stroke="var(--background-primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
		</svg>
	) : (
		<svg className="cfg-option__check" width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
			<rect x="0.75" y="0.75" width="18.5" height="18.5" rx="4.25" fill="var(--background-primary)" stroke="var(--text-primary)" strokeWidth="1.5" />
		</svg>
	);
}

function Thumb({ src, alt }: { src?: string; alt?: string }) {
	if (!src) return null;
	return (
		<span className="cfg-option__thumb">
			<img src={src} alt={alt || ''} loading="lazy" />
		</span>
	);
}

export default function Option({
	selected = false,
	status,
	variant = 'default',
	type = 'radio',
	direction = 'vertical',
	align = 'left',
	label,
	fieldName,
	sublabel,
	price,
	imageAlt,
	innerImage,
	helpText,
	badge,
	tags = [],
	disabled = false,
	locked = false,
	onSelect,
	formatPrice = defaultFormatPrice,
	className = '',
}: OptionProps) {
	const thumbSrc = innerImage;
	const displayName = (fieldName && fieldName.trim()) || label;
	const isLocked = !!locked;
	const isSelected = (status ? status === 'selected' : selected) || isLocked;
	const isImage = !!thumbSrc;
	const isCheckbox = type === 'checkbox';
	const priceValue = Number(price);
	const priceLabel =
		price !== undefined && price !== null && Number.isFinite(priceValue) ? formatPrice(priceValue) : null;

	const classes = [
		'cfg-root',
		'cfg-option',
		`cfg-option--${direction}`,
		`cfg-option--${isImage ? 'image' : 'default'}`,
		`cfg-option--${align}`,
		disabled && 'is-disabled',
		isLocked && 'is-locked',
		isCheckbox ? 'cfg-option--checkbox' : 'cfg-option--radio',
		isSelected && 'is-selected',
		className,
	]
		.filter(Boolean)
		.join(' ');

	const tooltipEl = helpText ? (
		<Tooltip title={displayName} text={helpText} className={isImage ? 'cfg-option__tooltip--overlay' : 'cfg-option__tooltip--inline'} />
	) : null;

	const labelBlock = (
		<span className="cfg-option__label">
			<span className="cfg-option__name-row">
				<span className="cfg-option__name">{displayName}</span>
				{!isImage && tooltipEl}
			</span>
			{sublabel ? <span className="cfg-option__sub">{sublabel}</span> : null}
		</span>
	);

	const priceChip =
		priceLabel || badge || tags.length > 0 ? (
			<span className="cfg-option__chips">
				{priceLabel && (
					<Badge type="price" className="cfg-option__price">
						{priceLabel}
					</Badge>
				)}
				{tags
					.map((t) => (typeof t === 'string' ? { label: t, icon: undefined } : t))
					.map((t) => (
						<Badge key={t.label} type="tag" icon={t.icon} className="cfg-option__tag">
							{t.label}
						</Badge>
					))}
				{badge && <span className="cfg-option__badge">{badge}</span>}
			</span>
		) : null;

	let body: React.ReactNode;
	if (!isImage) {
		body =
			direction === 'horizontal' ? (
				<>
					{isCheckbox && <CheckIndicator checked={isSelected} />}
					{labelBlock}
					{priceChip}
				</>
			) : (
				<>
					{isCheckbox && <CheckIndicator checked={isSelected} />}
					<span className="cfg-option__stack">
						{labelBlock}
						{priceChip && <span className="cfg-option__price-row">{priceChip}</span>}
					</span>
				</>
			);
	} else if (direction === 'horizontal') {
		body = (
			<>
				{isCheckbox && <CheckIndicator checked={isSelected} />}
				<Thumb src={thumbSrc} alt={imageAlt} />
				{labelBlock}
				{priceChip}
			</>
		);
	} else {
		body = (
			<>
				<span className="cfg-option__media-row">
					<span className="cfg-option__media">
						{isCheckbox && <CheckIndicator checked={isSelected} />}
						<Thumb src={thumbSrc} alt={imageAlt} />
						{tooltipEl}
					</span>
					{priceChip}
				</span>
				{labelBlock}
			</>
		);
	}

	return (
		<button
			type="button"
			role={isCheckbox ? 'checkbox' : 'radio'}
			aria-checked={isSelected}
			aria-disabled={disabled || locked || undefined}
			disabled={disabled}
			className={classes}
			onClick={() => !disabled && !locked && onSelect?.()}
		>
			{body}
		</button>
	);
}
