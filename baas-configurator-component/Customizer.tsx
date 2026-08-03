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
import {
	SECTIONS,
	PREVIEW_GROUPS,
	PREVIEW_FULLBLEED,
	GROUP_GUIDES,
	REQUIRED_GROUPS,
	isMulti,
	isOptional,
	sectionOf,
	parentOf,
} from './customizer.config';
import { themeToCssVars } from './core/theme';
import { themeFor } from './brands';
import ShareModal from './core/data/components/ShareModal';
import Modal from './core/data/components/Modal';
import ComparisonTable from './core/data/components/ComparisonTable';
import Tooltip from './core/data/components/Tooltip';
import LeaseModal from './core/data/components/LeaseModal';
import LoadingScreen from './core/data/components/LoadingScreen';
import { useShareUrlSync } from './core/data/shareUrl';
import { usePreviewGroup } from './core/data/usePreviewGroup';
import { selectedOptions } from './core/data/useConfiguratorData';

/**
 * Customizer — thin composition of the four-step configurator.
 * State: useSelection. Group rendering: ConfiguratorGroup. Step flow: SECTIONS.
 */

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
	const sel = useSelection(config, {
		isMulti,
		noDefault: (g) => REQUIRED_GROUPS.includes(g.id) || isOptional(g),
	});

	const [section, setSection] = useState<string>(SECTIONS[0].id);
	const [visited, setVisited] = useState<string[]>([]);
	const [qty, setQty] = useState(1);
	const [modal, setModal] = useState<'save' | 'share' | 'lease' | null>(null);
	const [reviewOpen, setReviewOpen] = useState(false);
	const pendingScrollGroup = useRef<string | null>(null);
	const [guideFor, setGuideFor] = useState<string | null>(null);
	const shareUrl = useShareUrlSync(config, sel, isMulti);

	// Dynamic preview: the supported group currently in view drives the image.
	const formRef = useRef<HTMLDivElement>(null);
	const activePreviewGroup = usePreviewGroup(formRef, PREVIEW_GROUPS, section);
	// Tighter band for the preview tooltip (rule: only while the group is
	// properly in view), independent of the image-switching band.
	const tooltipGroup = usePreviewGroup(formRef, PREVIEW_GROUPS, section, '-40% 0px -55% 0px');
	// Open-state persists PER GROUP until explicitly closed via the X.
	const [openTooltips, setOpenTooltips] = useState<Record<string, boolean>>({});
	// Fullness travels WITH the image: a fallback image keeps the sizing of
	// its source (bike shots full, product close-ups contained), regardless
	// of which group is currently active.
	const lastPreview = useRef<{ images: string[]; full: boolean }>({ images: [], full: true });
	const preview = useMemo(() => {
		if (config && activePreviewGroup) {
			const g = config.groups.find((x) => x.id === activePreviewGroup);
			const img = g ? selectedOptions(g, sel.variantId, sel.selection)[0]?.image : undefined;
			if (img)
				return {
					images: [img],
					full: PREVIEW_FULLBLEED.includes(activePreviewGroup),
				};
			// active group's selection has no image → keep the most recent
			// preview AND its sizing (spec: never empty)
			if (lastPreview.current.images.length > 0) return lastPreview.current;
		}
		// no active group → live default stack (bike shot, always full)
		return sel.previewImages.length > 0 ? { images: sel.previewImages, full: true } : lastPreview.current;
	}, [config, activePreviewGroup, sel.variantId, sel.selection, sel.previewImages]);
	const previewImages = preview.images;
	useEffect(() => {
		if (preview.images.length > 0) lastPreview.current = preview;
	}, [preview]);

	// Land at the top of the form when switching tabs (the internal scroll
	// container keeps its scrollTop across content swaps otherwise).
	useEffect(() => {
		const el = formRef.current;
		if (!el) return;
		const gid = pendingScrollGroup.current;
		if (gid) {
			pendingScrollGroup.current = null;
			const target = el.querySelector(`[data-group-anchor="${gid}"]`);
			if (target) {
				target.scrollIntoView({ block: 'start', behavior: 'smooth' });
				return;
			}
		}
		el.scrollTo({ top: 0 });
		// mobile layout: the PAGE scrolls, not the form — bring the form top
		// back into view if we're scrolled past it
		if (el.scrollHeight <= el.clientHeight + 1 && typeof window !== 'undefined') {
			const top = el.getBoundingClientRect().top + window.scrollY;
			if (window.scrollY > top) window.scrollTo({ top });
		}
	}, [section]);

	const changeSection = (next: string): void => {
		if (next === section) return;
		const targetIndex = SECTIONS.findIndex((x) => x.id === next);
		const currentIndex = SECTIONS.findIndex((x) => x.id === section);
		// Forward navigation requires every step BEFORE the target to have its
		// required groups satisfied (same rule as the disabled Next button).
		if (targetIndex > currentIndex && config) {
			for (let i = 0; i < targetIndex; i++) {
				const secId = SECTIONS[i].id;
				const missing = config.groups.some(
					(g) =>
						REQUIRED_GROUPS.includes(g.id) && sectionOf(g) === secId && (g.options[sel.variantId] ?? []).length > 0 && !sel.selection[g.id],
				);
				if (missing) return; // blocked — stay where we are
			}
		}
		setVisited((v) => (v.includes(section) ? v : [...v, section]));
		setSection(next);
	};

	const jumpToGroup = (lineId: string): void => {
		setReviewOpen(false);
		const gid = lineId === 'model' ? null : lineId.split(':')[0];
		const g = gid ? config?.groups.find((x) => x.id === gid) : undefined;
		const target = g ? sectionOf(g) : SECTIONS[0].id;
		if (target === section) {
			const el = formRef.current?.querySelector(`[data-group-anchor="${gid}"]`);
			if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
			else formRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
			return;
		}
		pendingScrollGroup.current = gid;
		changeSection(target);
	};

	const sectionIndex = SECTIONS.findIndex((s) => s.id === section);
	const goNext = () => sectionIndex < SECTIONS.length - 1 && changeSection(SECTIONS[sectionIndex + 1].id);
	const goPrev = () => sectionIndex > 0 && changeSection(SECTIONS[sectionIndex - 1].id);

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
			<div style={themeVars}>
				<LoadingScreen logoUrl={themeFor(brand).logo} />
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
	// Required groups on a given step (visible, non-empty for this model)
	// that still lack a selection.
	const missingRequiredFor = (sectionId: string) =>
		config.groups.filter(
			(g) =>
				REQUIRED_GROUPS.includes(g.id) && sectionOf(g) === sectionId && (g.options[sel.variantId] ?? []).length > 0 && !sel.selection[g.id],
		);
	const missingRequired = missingRequiredFor(section);

	// A step shows as completed once the user has gone through it AND its
	// required groups are satisfied.
	// Tabs that forward navigation can't reach yet — same predicate as the
	// changeSection guard, surfaced for the blocked visual state.
	const blockedIds = SECTIONS.filter((sec) => {
		const t = SECTIONS.findIndex((x) => x.id === sec.id);
		if (t <= sectionIndex) return false;
		for (let i = 0; i < t; i++) {
			if (missingRequiredFor(SECTIONS[i].id).length > 0) return true;
		}
		return false;
	}).map((sec) => sec.id);

	const completedIds = SECTIONS.filter(
		(sec) => sec.id !== section && visited.includes(sec.id) && missingRequiredFor(sec.id).length === 0,
	).map((sec) => sec.id);

	const modelLabel = config.variants.find((v) => v.id === sel.variantId)?.label ?? 'BAAS Bike';

	return (
		<div className="cfg-root cfg-page" style={themeVars}>
			{/* ---------- Left: preview + build review ---------- */}
			<div className="cfg-page__preview">
				{(() => {
					if (!tooltipGroup) return null;
					const g = config.groups.find((x) => x.id === tooltipGroup);
					const opt = g ? selectedOptions(g, sel.variantId, sel.selection)[0] : undefined;
					if (!opt || !opt.helpText) return null;
					const order = config.groups.filter((x) => PREVIEW_GROUPS.includes(x.id));
					const parity = order.findIndex((x) => x.id === tooltipGroup) % 2 === 0 ? 'preview-even' : 'preview-odd';
					return (
						<div className={`cfg-preview__tooltip ${parity}`}>
							<Tooltip
								title={opt.label}
								text={opt.helpText}
								open={!!openTooltips[tooltipGroup]}
								onOpenChange={(o) => setOpenTooltips((prev) => ({ ...prev, [tooltipGroup]: o }))}
							/>
						</div>
					);
				})()}
				<Preview
					images={previewImages}
					duration={0}
					transitionKey={activePreviewGroup ?? 'default'}
					transitionIndex={activePreviewGroup && config ? config.groups.findIndex((g) => g.id === activePreviewGroup) : -1}
					fullWidth={preview.full}
					alt="Your configured bike"
				/>
				<SecondaryNav
					open={reviewOpen}
					onToggle={setReviewOpen}
					count={sel.summaryLines.length}
					onSave={() => setModal('save')}
					onShare={() => setModal('share')}
				>
					<SummaryTable lines={sel.summaryLines} total={sel.total} formatPrice={money.euro} onLineClick={(line) => jumpToGroup(line.id)} />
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
					<TabBar tabs={SECTIONS} value={section} onChange={changeSection} completedIds={completedIds} blockedIds={blockedIds} />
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
						topLevelGroups.map((g) => {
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
									isOptional={isOptional}
									onClearRadio={sel.clearRadio}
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
							return (
								<div key={g.id} data-group-anchor={g.id} {...(PREVIEW_GROUPS.includes(g.id) ? { 'data-preview-group': g.id } : {})}>
									{el}
								</div>
							);
						})}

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
									title: 'Looking to lease?',
									text: 'Get your build now, pay monthly.',
									linkLabel: 'View lease options',
									href: '#lease',
									onClick: () => setModal('lease'),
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
							<div className="cfg-modal__body">
								{GROUP_GUIDES[guideFor].body.map((para) => (
									<p key={para.slice(0, 24)}>{para}</p>
								))}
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

				<LeaseModal
					open={modal === 'lease'}
					onClose={() => setModal(null)}
					submitUrl={configUrl.replace(/\/config\/?(\?.*)?$/, '') + '/lease'}
					buildUrl={shareUrl}
					model={modelLabel}
					total={sel.total}
				/>

				{(modal === 'save' || modal === 'share') && <ShareModal open kind={modal} url={shareUrl} onClose={() => setModal(null)} />}

				<CheckoutNav
					price={sel.total}
					subtext="Free shipping • Delivery: 5-15 working days"
					formatPrice={money.euro}
					primaryDisabled={missingRequired.length > 0}
					onPrevious={sectionIndex > 0 ? goPrev : undefined}
					{...(section === 'summary' ? { onAddToCart: addToCart } : { onNext: goNext })}
				/>
			</div>
		</div>
	);
}
