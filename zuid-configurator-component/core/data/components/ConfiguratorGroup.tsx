import React from 'react';
import OptionGroup from './OptionGroup';
import ColorCategoryGroup, { hasColorCategories } from './ColorCategoryGroup';
import Badge from './Badge';
import { WorkerGroup, WorkerOption, Selection, layoutFor, isSwatchLayout, selectedOptions, optionsForModel, optionsToData } from '../useConfiguratorData';
import type { makeFormatters } from '../useConfiguratorData';

/**
 * ConfiguratorGroup — maps one WorkerGroup (plus its nested children) onto
 * the OptionGroup component. Client specifics (multi semantics, nesting)
 * arrive as predicates so this stays reusable across projects.
 */

export type Money = ReturnType<typeof makeFormatters>;

export interface ConfiguratorGroupProps {
	group: WorkerGroup;
	allGroups: WorkerGroup[];
	variantId: string;
	selection: Selection;
	onRadio: (gid: string, id: string) => void;
	onMulti: (gid: string, ids: string[]) => void;
	money: Money;
	isMulti: (g: WorkerGroup) => boolean;
	/** Optional single-select: clicking the selected option deselects it. */
	isOptional?: (g: WorkerGroup) => boolean;
	/** Required group: title gets an asterisk. */
	isRequired?: (g: WorkerGroup) => boolean;
	onClearRadio?: (gid: string) => void;
	parentOf: (g: WorkerGroup) => string | undefined;
	/** Optional help footer per group: returns props or undefined. */
	helpFor?: (g: WorkerGroup) => { helpText?: string; linkLabel?: string; onClick?: () => void } | undefined;
	/** Optional live filter (parent available-on). Used for nested groups. */
	filterOptions?: (g: WorkerGroup) => WorkerOption[];
}

export default function ConfiguratorGroup(props: ConfiguratorGroupProps) {
	const {
		group: g,
		allGroups,
		variantId,
		selection,
		onRadio,
		onMulti,
		money,
		isMulti,
		isOptional,
		isRequired,
		onClearRadio,
		parentOf,
		helpFor,
		filterOptions,
	} = props;
	const help = helpFor?.(g);

	const children = allGroups.filter((c) => {
		const parent = parentOf(c);
		return parent === g.id || parent === g.collectionSlug;
	});
	const multi = isMulti(g);
	const workerOpts = filterOptions ? filterOptions(g) : optionsForModel(g, variantId);
	const sel = selectedOptions({ ...g, options: { ...g.options, [variantId || '_']: workerOpts } }, variantId || '_', selection)[0];

	const rawOpts = workerOpts;
	const optionId = (o: WorkerOption) => (typeof o.slug === 'string' && o.slug ? o.slug : o.id);
	const radioIds = new Set(rawOpts.filter((o) => o.radio).map(optionId));
	const splitRadio = multi && radioIds.size > 0;
	const arr = Array.isArray(selection[g.id]) ? (selection[g.id] as string[]) : [];
	const radioValue = arr.find((id) => radioIds.has(id)) ?? null;
	const checkedValue = arr.filter((id) => !radioIds.has(id));
	const allOpts = optionsToData(workerOpts);
	const radioOpts = allOpts.filter((o) => radioIds.has(o.id));
	const checkOpts = allOpts.filter((o) => !radioIds.has(o.id));
	const rawRadio = String(selection[g.id] || '');
	const matchedOpt = rawOpts.find((o) => o.id === rawRadio || optionId(o) === rawRadio);
	const matchedRadioId = matchedOpt ? optionId(matchedOpt) : rawRadio || null;

	const setRadioSubset = (id: string): void => {
		const radioOpt = rawOpts.find((o) => o.id === id || optionId(o) === id);
		if (radioOpt?.mandatory && id === radioValue) return;
		const lockedRadio = rawOpts.find((o) => o.mandatory && radioIds.has(optionId(o)));
		if (lockedRadio && optionId(lockedRadio) !== id) return;
		const next =
			id === radioValue
				? checkedValue // toggle-off
				: [...checkedValue, id];
		const lockedChecks = rawOpts.filter((o) => o.mandatory && !radioIds.has(optionId(o))).map(optionId);
		onMulti(g.id, [...new Set([...next, ...lockedChecks])]);
	};
	const setCheckSubset = (ids: string[]): void => {
		const locked = rawOpts.filter((o) => o.mandatory && !radioIds.has(optionId(o))).map(optionId);
		onMulti(g.id, [...new Set([...ids, ...locked, ...(radioValue ? [radioValue] : [])])]);
	};

	const setRadio = (id: string): void => {
		const locked = rawOpts.find((o) => o.mandatory);
		if (locked && optionId(locked) !== id) return;
		if (isRequired?.(g) && (selection[g.id] as string) === id) return;
		if (locked && (selection[g.id] as string) === id) return;
		if (isOptional?.(g) && (selection[g.id] as string) === id && onClearRadio) {
			onClearRadio(g.id);
		} else {
			onRadio(g.id, id);
		}
	};

	const categorized = !multi && hasColorCategories(rawOpts) && (!g.layout || isSwatchLayout(g.layout));
	const useSwatch = isSwatchLayout(g.layout) || rawOpts.some((o) => o.swatch);

	const groupEl = splitRadio ? (
		<div className="cfg-group-split">
			<OptionGroup
				title={g.label}
				required={isRequired?.(g)}
				subtitle={g.description || undefined}
				options={radioOpts}
				optionVariant={radioOpts.some((o) => o.innerImage) ? 'image' : 'default'}
				layout="grid-2"
				formatPrice={money.delta}
				type="radio"
				value={radioValue}
				onChange={setRadioSubset}
				helpText={help?.helpText}
				helpLinkLabel={help?.linkLabel}
				onHelpLinkClick={help?.onClick}
			/>
			{checkOpts.length > 0 && (
				<OptionGroup
					options={checkOpts}
					optionVariant={checkOpts.some((o) => o.innerImage) ? 'image' : 'default'}
					optionDirection="horizontal"
					layout={layoutFor(g.layout)}
					formatPrice={money.delta}
					type="checkbox"
					value={checkedValue}
					onChange={setCheckSubset}
				/>
			)}
		</div>
	) : categorized ? (
		<ColorCategoryGroup
			title={g.label}
			subtitle={g.description || undefined}
			required={isRequired?.(g)}
			options={allOpts}
			value={matchedRadioId}
			onChange={setRadio}
			formatPrice={money.delta}
			helpText={help?.helpText}
			helpLinkLabel={help?.linkLabel}
			onHelpLinkClick={help?.onClick}
		/>
	) : (
		<OptionGroup
			title={g.label}
			subtitle={g.description || undefined}
			headingAccessory={
				rawOpts.some((o) => o.swatch) && g.showName && sel ? (
					<>
						<span className="cfg-optgroup__accessory-name">{sel.label}</span>
						{sel.price != null && Number.isFinite(Number(sel.price)) ? (
							<Badge type="price">{money.delta(sel.price)}</Badge>
						) : null}
					</>
				) : undefined
			}
			options={allOpts}
			optionVariant={
				useSwatch ? 'swatch' : rawOpts.some((o) => o.innerImage) ? 'image' : 'default'
			}
			optionDirection={multi ? 'horizontal' : undefined}
			layout={layoutFor(g.layout)}
			formatPrice={money.delta}
			required={isRequired?.(g)}
			helpText={help?.helpText}
			helpLinkLabel={help?.linkLabel}
			onHelpLinkClick={help?.onClick}
			{...(multi
				? {
						type: 'checkbox' as const,
						value: Array.isArray(selection[g.id])
							? (selection[g.id] as string[])
							: selection[g.id]
								? [String(selection[g.id])]
								: [],
						onChange: (ids: string[]) => {
							const locked = rawOpts.filter((o) => o.mandatory).map(optionId);
							const next = [...new Set([...ids, ...locked])];
							if (isRequired?.(g) && next.length === 0) return;
							onMulti(g.id, next);
						},
					}
				: {
						type: 'radio' as const,
						value: matchedRadioId,
						onChange: setRadio,
					})}
		/>
	);

	if (children.length === 0) return groupEl;

	const parentHasSelection = selectedOptions(g, variantId, selection).length > 0;

	return (
		<div className="cfg-group-with-children">
			{groupEl}
			{children.map((c) => {
				if ((isMulti(g) || isOptional?.(g)) && !parentHasSelection) return null;
				const childOpts = filterOptions ? filterOptions(c) : optionsForModel(c, variantId);
				if (childOpts.length === 0) return null;
				return (
					<div key={c.id} className="cfg-subgroup" data-group-anchor={c.id}>
						<ConfiguratorGroup
							{...props}
							group={{ ...c, options: { ...c.options, [variantId]: childOpts } }}
							allGroups={allGroups}
						/>
					</div>
				);
			})}
		</div>
	);
}
