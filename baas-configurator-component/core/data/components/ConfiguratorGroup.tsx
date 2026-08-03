import React from 'react';
import OptionGroup from './OptionGroup';
import Badge from './Badge';
import { WorkerGroup, Selection, groupOptionsFor, layoutFor, selectedOptions } from '../useConfiguratorData';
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
	onClearRadio?: (gid: string) => void;
	parentOf: (g: WorkerGroup) => string | undefined;
	/** Optional help footer per group: returns props or undefined. */
	helpFor?: (g: WorkerGroup) => { helpText: string; linkLabel: string; onClick: () => void } | undefined;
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
		onClearRadio,
		parentOf,
		helpFor,
	} = props;
	const help = helpFor?.(g);

	const children = allGroups.filter((c) => parentOf(c) === g.id);
	const multi = isMulti(g);
	const sel = selectedOptions(g, variantId, selection)[0];

	// CMS "Radio Option" flag: flagged items of a multi group render as an
	// exclusive, deselectable radio-style subset (grid-2, no check square)
	// above the regular checkboxes — still ONE group in the selection.
	const rawOpts = g.options[variantId] ?? [];
	const radioIds = new Set(rawOpts.filter((o) => o.radio).map((o) => o.id));
	const splitRadio = multi && radioIds.size > 0;
	const arr = Array.isArray(selection[g.id]) ? (selection[g.id] as string[]) : [];
	const radioValue = arr.find((id) => radioIds.has(id)) ?? null;
	const checkedValue = arr.filter((id) => !radioIds.has(id));
	const allOpts = groupOptionsFor(g, variantId);
	const radioOpts = allOpts.filter((o) => radioIds.has(o.id));
	const checkOpts = allOpts.filter((o) => !radioIds.has(o.id));

	const setRadioSubset = (id: string): void => {
		const next =
			id === radioValue
				? checkedValue // toggle-off
				: [...checkedValue, id];
		onMulti(g.id, next);
	};
	const setCheckSubset = (ids: string[]): void => {
		onMulti(g.id, radioValue ? [...ids, radioValue] : ids);
	};

	const groupEl = splitRadio ? (
		<div className="cfg-group-split">
			<OptionGroup
				title={g.label}
				subtitle={g.description || undefined}
				options={radioOpts}
				optionVariant={radioOpts.some((o) => o.image) ? 'image' : 'default'}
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
					optionVariant={checkOpts.some((o) => o.image) ? 'image' : 'default'}
					optionDirection="horizontal"
					layout={layoutFor(g.layout)}
					formatPrice={money.delta}
					type="checkbox"
					value={checkedValue}
					onChange={setCheckSubset}
				/>
			)}
		</div>
	) : (
		<OptionGroup
			title={g.label}
			subtitle={g.description || undefined}
			headingAccessory={
				(g.options[variantId] ?? []).some((o) => o.swatch) && g.showName && sel ? (
					<>
						<span className="cfg-optgroup__accessory-name">{sel.label}</span>
						{(sel.price ?? 0) > 0 && <Badge type="price">{money.delta(sel.price ?? 0)}</Badge>}
					</>
				) : undefined
			}
			options={groupOptionsFor(g, variantId)}
			optionVariant={
				(g.options[variantId] ?? []).some((o) => o.swatch)
					? 'swatch'
					: (g.options[variantId] ?? []).some((o) => o.image) && multi
						? 'image'
						: 'default'
			}
			optionDirection={multi ? 'horizontal' : undefined}
			layout={layoutFor(g.layout)}
			formatPrice={money.delta}
			helpText={help?.helpText}
			helpLinkLabel={help?.linkLabel}
			onHelpLinkClick={help?.onClick}
			{...(multi
				? {
						type: 'checkbox' as const,
						value: (selection[g.id] as string[]) ?? [],
						onChange: (ids: string[]) => onMulti(g.id, ids),
					}
				: {
						type: 'radio' as const,
						value: (selection[g.id] as string) ?? null,
						onChange: (id: string) => {
							if (isOptional?.(g) && (selection[g.id] as string) === id && onClearRadio) {
								onClearRadio(g.id); // toggle-off: optional group, same option clicked
							} else {
								onRadio(g.id, id);
							}
						},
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
				if ((c.options[variantId] ?? []).length === 0) return null; // empty for this variant
				return (
					<div key={c.id} className="cfg-subgroup">
						<ConfiguratorGroup {...props} group={c} />
					</div>
				);
			})}
		</div>
	);
}
