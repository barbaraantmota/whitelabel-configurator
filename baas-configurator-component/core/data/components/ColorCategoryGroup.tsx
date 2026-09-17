import React, { useMemo } from 'react';
import Badge from './Badge';
import ColorSwatch from './ColorSwatch';
import type { OptionData } from './Option';
import { compareOptions, optionDisplayName } from '../useConfiguratorData';
import { useT } from '../../i18n';

/**
 * ColorCategoryGroup — accordion radios that group frame colours by CMS
 * color-category. Expanded card shows the swatches for that category;
 * collapsed cards show the lowest price in the category ("van +€…").
 *
 * Converted from Figma node 2753-18362 (INT–BAAS).
 */

export interface ColorCategoryGroupProps {
	title?: string;
	subtitle?: string;
	required?: boolean;
	options: OptionData[];
	value: string | null;
	onChange: (id: string, option: OptionData) => void;
	formatPrice?: (price: number | undefined) => string;
	helpText?: string;
	helpLinkLabel?: string;
	onHelpLinkClick?: () => void;
	helpLinkHref?: string;
	className?: string;
}

interface CategoryBucket {
	id: string;
	label: string;
	spec?: string;
	order: number;
	options: OptionData[];
}

export function hasColorCategories(options: { category?: string; categoryLabel?: string }[]): boolean {
	return options.some((o) => !!(o.category || o.categoryLabel));
}

function bucketsFor(options: OptionData[]): CategoryBucket[] {
	const map = new Map<string, CategoryBucket>();
	const uncategorized: OptionData[] = [];

	for (const o of options) {
		const key = o.category || o.categoryLabel || '';
		if (!key) {
			uncategorized.push(o);
			continue;
		}
		let bucket = map.get(key);
		if (!bucket) {
			bucket = {
				id: key,
				label: o.categoryLabel || '',
				spec: o.categorySpec,
				order: o.categoryOrder ?? 99,
				options: [],
			};
			map.set(key, bucket);
		} else if (!bucket.label && o.categoryLabel) {
			bucket.label = o.categoryLabel;
			bucket.spec = o.categorySpec || bucket.spec;
			if (o.categoryOrder != null) bucket.order = o.categoryOrder;
		}
		bucket.options.push(o);
	}

	for (const bucket of map.values()) {
		bucket.options.sort(compareOptions);
	}
	uncategorized.sort(compareOptions);

	const buckets = [...map.values()].sort((a, b) => a.order - b.order || a.label.localeCompare(b.label));
	if (uncategorized.length) {
		buckets.push({ id: '_uncategorized', label: '', spec: undefined, order: 999, options: uncategorized });
	}
	return buckets;
}

function cheapestOf(options: OptionData[]): OptionData | undefined {
	const available = options.filter((o) => !o.disabled);
	const pool = available.length ? available : options;
	if (pool.length === 0) return undefined;
	return [...pool].sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0))[0];
}

function lowestPrice(options: OptionData[]): number | undefined {
	let min: number | undefined;
	for (const o of options) {
		if (o.price == null || !Number.isFinite(Number(o.price))) continue;
		const n = Number(o.price);
		if (min == null || n < min) min = n;
	}
	return min;
}

export default function ColorCategoryGroup({
	title,
	subtitle,
	required = false,
	options,
	value,
	onChange,
	formatPrice,
	helpText,
	helpLinkLabel,
	onHelpLinkClick,
	helpLinkHref,
	className = '',
}: ColorCategoryGroupProps) {
	const t = useT();
	const groupId = useMemo(() => `catgroup-${Math.random().toString(36).slice(2, 8)}`, []);
	const buckets = useMemo(() => bucketsFor(options), [options]);

	const selected = options.find((o) => o.id === value) ?? null;
	const expandedId = selected ? selected.category || selected.categoryLabel || '_uncategorized' : null;

	const handleCategory = (bucket: CategoryBucket): void => {
		if (bucket.options.some((o) => o.id === value)) return;
		const pick = cheapestOf(bucket.options);
		if (pick && !pick.disabled) onChange(pick.id, pick);
	};

	const handleSwatch = (opt: OptionData): void => {
		if (opt.disabled) return;
		onChange(opt.id, opt);
	};

	const priceLabel = (n: number | undefined, prefix = '') => {
		const value = Number(n);
		if (!Number.isFinite(value)) return null;
		const body = (formatPrice ? formatPrice(value) : '') || `€${Math.abs(value)}`;
		return `${prefix}${body}`;
	};

	return (
		<fieldset className={`cfg-root cfg-optgroup cfg-catgroup ${className}`.trim()} aria-labelledby={title ? `${groupId}-title` : undefined}>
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
					</div>
				</div>
			)}

			<div className="cfg-catgroup__list" role="radiogroup" aria-labelledby={title ? `${groupId}-title` : undefined}>
				{buckets.map((bucket) => {
					const expanded = bucket.id === expandedId;
					const selectedInBucket = bucket.options.find((o) => o.id === value);
					const fromPrice = lowestPrice(bucket.options);
					const selectedHasPrice =
						selectedInBucket?.price != null && Number.isFinite(Number(selectedInBucket.price));
					const collapsedBadge = fromPrice == null ? null : priceLabel(fromPrice, t('priceFrom'));
					const expandedBadge = selectedHasPrice ? priceLabel(Number(selectedInBucket?.price), '+') : null;

					return (
						<div key={bucket.id} className={`cfg-cat${expanded ? ' is-expanded' : ''}`}>
							<button
								type="button"
								role="radio"
								aria-checked={expanded}
								aria-expanded={expanded}
								aria-controls={`${groupId}-${bucket.id}-panel`}
								className="cfg-cat__header"
								onClick={() => handleCategory(bucket)}
							>
								<span className="cfg-cat__text">
									{bucket.label ? <span className="cfg-cat__name">{bucket.label}</span> : null}
									{bucket.spec ? <span className="cfg-cat__spec">{bucket.spec}</span> : null}
								</span>
								{expanded && selectedInBucket ? (
									<span className="cfg-cat__meta">
										<span className="cfg-cat__color-name">{optionDisplayName(selectedInBucket)}</span>
										{expandedBadge ? (
											<Badge type="price" className="cfg-option__price">
												{expandedBadge}
											</Badge>
										) : null}
									</span>
								) : (
									collapsedBadge && (
										<Badge type="price" className="cfg-option__price">
											{collapsedBadge}
										</Badge>
									)
								)}
							</button>

							{expanded && (
								<div
									id={`${groupId}-${bucket.id}-panel`}
									className="cfg-cat__panel"
									role="radiogroup"
									aria-label={bucket.label || title || t('colors')}
								>
									<div className="cfg-cat__swatches">
										{bucket.options.map((opt) => (
											<ColorSwatch
												key={opt.id}
												type="radio"
												color={opt.color ?? '#ccc'}
												color2={opt.color2}
												name={optionDisplayName(opt)}
												selected={opt.id === value}
												disabled={opt.disabled}
												locked={!!opt.mandatory}
												onSelect={() => handleSwatch(opt)}
											/>
										))}
									</div>
								</div>
							)}
						</div>
					);
				})}
			</div>

			{(helpText || helpLinkLabel) && (
				<>
					<hr className="cfg-optgroup__divider" />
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
				</>
			)}
		</fieldset>
	);
}
