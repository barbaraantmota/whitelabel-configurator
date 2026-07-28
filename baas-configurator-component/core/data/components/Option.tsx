import React from 'react';
import Badge from './Badge';
import Tooltip from './Tooltip';

/**
 * Option — configurator option card.
 *
 * Converted from Figma component set 2183-3008 (INT–BAAS).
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
	sublabel?: string;
	price?: number;
	image?: string;
	imageAlt?: string;
	/** CSS colour from CMS — required when rendered as a swatch. */
	color?: string;
	/** Optional accent badge, e.g. "Best seller". */
	badge?: string;
	/** Muted tag chips from the CMS Tags collection, e.g. ["Ideal for beginners"]. */
	tags?: string[];
	/** Per-option help text (CMS field help-text) — shows the info-dot tooltip on the image. */
	helpText?: string;
	disabled?: boolean;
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
	sublabel?: string;
	price?: number;
	/** URL for the 64px thumb (variant="image"). */
	image?: string;
	imageAlt?: string;
	/** Help text — renders the info-dot tooltip over the thumb when set. */
	helpText?: string;
	/** Optional accent badge chip rendered next to the price, e.g. "Best seller". */
	badge?: string;
	/** Muted tag chips rendered next to the price, e.g. ["Ideal for beginners"]. */
	tags?: string[];
	disabled?: boolean;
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
		<svg className="cfg-option__check" width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
			<rect width="20" height="20" rx="5" fill="var(--cfg-accent)" />
			<path d="M5.5 10.2l3 3 6-6.4" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
		</svg>
	) : (
		<svg className="cfg-option__check" width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
			<rect x="0.75" y="0.75" width="18.5" height="18.5" rx="4.25" fill="#fff" stroke="var(--cfg-muted)" strokeWidth="1.5" />
		</svg>
	);
}

function Thumb({ src, alt, tooltip }: { src?: string; alt?: string; tooltip?: { title: string; text: string } }) {
	if (!src) return null;
	const thumb = (
		<span className="cfg-option__thumb">
			<img src={src} alt={alt || ''} loading="lazy" />
		</span>
	);
	if (!tooltip) return thumb;
	return (
		<span className="cfg-option__thumb-wrap">
			{thumb}
			<Tooltip title={tooltip.title} text={tooltip.text} className="cfg-option__tooltip" />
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
	sublabel,
	price,
	image,
	imageAlt,
	helpText,
	badge,
	tags = [],
	disabled = false,
	onSelect,
	formatPrice = defaultFormatPrice,
	className = '',
}: OptionProps) {
	const isSelected = status ? status === 'selected' : selected;
	const isImage = variant === 'image' && !!image;
	const isCheckbox = type === 'checkbox';
	const priceLabel = price !== undefined ? formatPrice(price) : null;

	const classes = [
		'cfg-root',
		'cfg-option',
		`cfg-option--${direction}`,
		`cfg-option--${isImage ? 'image' : 'default'}`,
		`cfg-option--${align}`,
		isCheckbox ? 'cfg-option--checkbox' : 'cfg-option--radio',
		isSelected && 'is-selected',
		disabled && 'is-disabled',
		className,
	]
		.filter(Boolean)
		.join(' ');

	const labelBlock = (
		<span className="cfg-option__label">
			<span className="cfg-option__name">
				{label}
				{helpText && !isImage && <Tooltip title={label} text={helpText} className="cfg-option__tooltip--inline" />}
			</span>
			{sublabel && <span className="cfg-option__sub">{sublabel}</span>}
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
				{tags.map((t) => (
					<Badge key={t} type="tag" className="cfg-option__tag">
						{t}
					</Badge>
				))}
				{badge && <span className="cfg-option__badge">{badge}</span>}
			</span>
		) : null;

	/* Layout per Figma variant:
     - default/vertical:            label stack, price chip below
     - default/horizontal:          label left, price right
     - image/horizontal:            [check] thumb label price — one row
     - image/vertical (radio):      thumb …spread… price / label below
     - image/vertical (checkbox):   [check thumb] / label below, price top-right */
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
				<Thumb src={image} alt={imageAlt} tooltip={helpText ? { title: label, text: helpText } : undefined} />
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
						<Thumb src={image} alt={imageAlt} tooltip={helpText ? { title: label, text: helpText } : undefined} />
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
			disabled={disabled}
			className={classes}
			onClick={() => !disabled && onSelect?.()}
		>
			{body}
		</button>
	);
}
