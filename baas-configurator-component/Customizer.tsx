import React, { useEffect, useMemo, useRef, useState } from 'react';
import OptionGroup from './core/data/components/OptionGroup';
import SummaryTable from './core/data/components/SummaryTable';
import SecondaryNav from './core/data/components/SecondaryNav';
import CheckoutNav from './core/data/components/CheckoutNav';
import Preview from './core/data/components/Preview';
import Hero from './core/data/components/Hero';
import ConfiguratorGroup from './core/data/components/ConfiguratorGroup';
import SummaryStep from './core/data/components/SummaryStep';
import { TabBar } from './core/data/components/Tab';
import { useConfiguratorData, variantsToOptions, makeFormatters } from './core/data/useConfiguratorData';
import { useSelection } from './core/data/useSelection';
import { SECTIONS, PREVIEW_GROUPS, PREVIEW_FULLBLEED, GROUP_GUIDES, isMulti, sectionOf, parentOf } from './customizer.config';
import { themeToCssVars } from './core/theme';
import { themeFor } from './brands';
import ShareModal from './core/data/components/ShareModal';
import Modal from './core/data/components/Modal';
import ComparisonTable from './core/data/components/ComparisonTable';
import { useShareUrlSync } from './core/data/shareUrl';
import { usePreviewGroup } from './core/data/usePreviewGroup';
import { selectedOptions } from './core/data/useConfiguratorData';

export interface CustomizerProps {
	configUrl?: string;
	submitUrl?: string;
	currency?: string;
	locale?: string;
	/** Brand key from brands.ts — themes the whole configurator. */
	brand?: string;
}

export default function Customizer({
	configUrl = 'https://baascycling-v2.baascycling.workers.dev/config',
	submitUrl = '',
	currency = 'EUR',
	locale = 'nl-NL',
	brand = 'baas',
}: CustomizerProps) {
	const { config, loading, error } = useConfiguratorData(configUrl);
	const money = useMemo(() => makeFormatters(locale, currency), [locale, currency]);
	const themeVars = useMemo(() => themeToCssVars(themeFor(brand)), [brand]);
	const sel = useSelection(config, { isMulti });

	const [section, setSection] = useState<string>(SECTIONS[0].id);
	const [qty, setQty] = useState(1);
	const [modal, setModal] = useState<'save' | 'share' | null>(null);
	const [guideFor, setGuideFor] = useState<string | null>(null);
	const shareUrl = useShareUrlSync(config, sel, isMulti);

	// Dynamic preview: the supported group currently in view drives the image.
	const formRef = useRef<HTMLDivElement>(null);
	const activePreviewGroup = usePreviewGroup(formRef, PREVIEW_GROUPS, section);
	const lastPreview = useRef<string[]>([]);
	const previewImages = useMemo(() => {
		if (config && activePreviewGroup) {
			const g = config.groups.find((x) => x.id === activePreviewGroup);
			const img = g ? selectedOptions(g, sel.variantId, sel.selection)[0]?.image : undefined;
			if (img) return [img];
			// supported group in view but its selection has no image →
			// keep showing the most recent preview (spec: never empty)
			if (lastPreview.current.length > 0) return lastPreview.current;
		}
		// no active group (observer settling, summary tab, etc.) →
		// LIVE default stack, so colour/model changes always reflect
		return sel.previewImages.length > 0 ? sel.previewImages : lastPreview.current;
	}, [config, activePreviewGroup, sel.variantId, sel.selection, sel.previewImages]);
	useEffect(() => {
		if (previewImages.length > 0) lastPreview.current = previewImages;
	}, [previewImages]);

	const sectionIndex = SECTIONS.findIndex((s) => s.id === section);
	const goNext = () => sectionIndex < SECTIONS.length - 1 && setSection(SECTIONS[sectionIndex + 1].id);
	const goPrev = () => sectionIndex > 0 && setSection(SECTIONS[sectionIndex - 1].id);

	const addToCart = (): void => {
		const payload = {
			variantId: sel.variantId,
			selection: sel.selection,
			qty,
			total: sel.total,
			productTotal: sel.total * qty,
		};
		if (!submitUrl) {
			console.log('[customizer] add to cart', payload);
			return;
		}
		fetch(submitUrl, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(payload),
		}).catch((e) => console.error(e));
	};

	if (loading)
		return (
			<div className="cfg-root cfg-page" style={themeVars}>
				Loading…
			</div>
		);
	if (error || !config)
		return (
			<div className="cfg-root cfg-page" style={themeVars}>
				Configurator unavailable.
			</div>
		);

	const topLevelGroups = config.groups.filter(
		(g) => sectionOf(g) === section && !parentOf(g) && (g.options[sel.variantId] ?? []).length > 0, // hide groups empty for this variant
	);
	const modelLabel = config.variants.find((v) => v.id === sel.variantId)?.label ?? 'BAAS Bike';

	return (
		<div className="cfg-root cfg-page" style={themeVars}>
			{/* ---------- Left: preview + build review ---------- */}
			<div className="cfg-page__preview">
				<Preview
					images={previewImages}
					transitionKey={activePreviewGroup ?? 'default'}
					transitionIndex={activePreviewGroup && config ? config.groups.findIndex((g) => g.id === activePreviewGroup) : -1}
					fullWidth={!activePreviewGroup || PREVIEW_FULLBLEED.includes(activePreviewGroup)}
					alt="Your configured bike"
				/>
				<SecondaryNav count={sel.summaryLines.length} onSave={() => setModal('save')} onShare={() => setModal('share')}>
					<SummaryTable lines={sel.summaryLines} total={sel.total} formatPrice={money.euro} />
				</SecondaryNav>
			</div>

			{/* ---------- Right: form ---------- */}
			<div className="cfg-page__form" ref={formRef}>
				{section === 'your-bike' && (
					<Hero
						title="Customize your BAAS Bike"
						intro="Make it yours. From the painting to accessories and finishes, every detail is up to you."
					/>
				)}

				<div className="cfg-page__tabs">
					<TabBar tabs={SECTIONS} value={section} onChange={setSection} />
				</div>

				<div className="cfg-page__groups">
					{section === 'your-bike' && (
						<OptionGroup
							title="Choose your model"
							options={variantsToOptions(config.variants)}
							value={sel.variantId || null}
							onChange={(id) => sel.setVariant(id)}
							layout="row"
							formatPrice={money.from}
						/>
					)}

					{section !== 'summary' &&
						(() => {
							let previewIdx = -1;
							return topLevelGroups.map((g) => {
								const el = (
									<ConfiguratorGroup
										key={g.id}
										group={g}
										allGroups={config.groups}
										variantId={sel.variantId}
										selection={sel.selection}
										onRadio={sel.setRadio}
										onMulti={sel.setMulti}
										money={money}
										isMulti={isMulti}
										parentOf={parentOf}
										helpFor={(grp) => {
											const guide = GROUP_GUIDES[grp.id];
											return guide
												? {
														helpText: guide.helpText,
														linkLabel: guide.linkLabel,
														onClick: () => setGuideFor(grp.id),
													}
												: undefined;
										}}
									/>
								);
								if (!PREVIEW_GROUPS.includes(g.id)) return el;
								previewIdx += 1;
								return (
									<div key={g.id} data-preview-group={g.id} className={previewIdx % 2 === 0 ? 'preview-even' : 'preview-odd'}>
										{el}
									</div>
								);
							});
						})()}

					{section === 'summary' && (
						<SummaryStep
							title={
								<>
									Price breakdown for your
									<br />
									{modelLabel}
								</>
							}
							lines={sel.summaryLines}
							total={sel.total}
							money={money}
							qty={qty}
							onQtyChange={setQty}
							cards={[
								{
									title: 'Not ready to buy yet?',
									text: 'Save your configuration and come back at any time.',
									linkLabel: 'Save your configuration',
									href: '#save',
								},
								{
									title: 'Need financial options?',
									text: 'Talk to one of our experts to get answers or support.',
									linkLabel: 'Talk to us',
									href: '#contact',
								},
							]}
						/>
					)}
				</div>

				{guideFor && GROUP_GUIDES[guideFor] && (
					<Modal open onClose={() => setGuideFor(null)} ariaLabel={GROUP_GUIDES[guideFor].title}>
						<div className="cfg-modal__content">
							<div className="cfg-modal__header">
								<p className="cfg-modal__title">{GROUP_GUIDES[guideFor].title}</p>
							</div>
							{GROUP_GUIDES[guideFor].table &&
								(() => {
									const g = config.groups.find((x) => x.id === guideFor);
									const rows = (g?.options[sel.variantId] ?? []).map((o) => ({
										id: o.id,
										name: o.label,
										value1: o.value1,
										value2: o.value2,
									}));
									return rows.length > 0 ? <ComparisonTable columns={GROUP_GUIDES[guideFor].table!} rows={rows} /> : null;
								})()}
						</div>
					</Modal>
				)}

				{modal && <ShareModal open kind={modal} url={shareUrl} onClose={() => setModal(null)} />}

				<CheckoutNav
					price={sel.total}
					subtext="Free shipping • Delivery: 5-15 working days"
					formatPrice={money.euro}
					onPrevious={sectionIndex > 0 ? goPrev : undefined}
					{...(section === 'summary' ? { onAddToCart: addToCart } : { onNext: goNext })}
				/>
			</div>
		</div>
	);
}
