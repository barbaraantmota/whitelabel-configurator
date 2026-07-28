import React from 'react';
import OptionGroup from './OptionGroup';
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
	parentOf: (g: WorkerGroup) => string | undefined;
	/** Optional help footer per group: returns props or undefined. */
	helpFor?: (g: WorkerGroup) => { helpText: string; linkLabel: string; onClick: () => void } | undefined;
}

export default function ConfiguratorGroup(props: ConfiguratorGroupProps) {
	const { group: g, allGroups, variantId, selection, onRadio, onMulti, money, isMulti, parentOf, helpFor } = props;
	const help = helpFor?.(g);

	const children = allGroups.filter((c) => parentOf(c) === g.id);
	const multi = isMulti(g);
	const sel = selectedOptions(g, variantId, selection)[0];

	const groupEl = (
		<OptionGroup
			title={g.label}
			subtitle={g.description || undefined}
			headingAccessory={
				g.layout === 'swatch' && g.showName && sel ? (
					<>
						<span className="cfg-optgroup__accessory-name">{sel.label}</span>
						{sel.price > 0 && <span className="cfg-optgroup__accessory-chip">+ {money.euro(sel.price)}</span>}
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
						onChange: (id: string) => onRadio(g.id, id),
					})}
		/>
	);

	if (children.length === 0) return groupEl;

	const parentHasSelection = selectedOptions(g, variantId, selection).length > 0;

	return (
		<div className="cfg-group-with-children">
			{groupEl}
			{children.map((c) => {
				if (isMulti(g) && !parentHasSelection) return null;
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
