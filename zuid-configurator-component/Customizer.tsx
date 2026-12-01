'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import SummaryTable from './core/data/components/SummaryTable';
import SecondaryNav from './core/data/components/SecondaryNav';
import CheckoutNav from './core/data/components/CheckoutNav';
import Preview from './core/data/components/Preview';
import Hero from './core/data/components/Hero';
import GroupBlock from './core/data/components/GroupBlock';
import ScrollSections from './core/data/components/ScrollSections';
import SummaryStep from './core/data/components/SummaryStep';
import { TabBar } from './core/data/components/Tab';
import {
	useConfiguratorData,
	makeFormatters,
	canonicalModelId,
	optionsForModel,
	anyGroupOptions,
	selectedOptions,
	isBaseGroup,
	type WorkerGroup,
	type Selection,
	type ConfiguratorDataState,
} from './core/data/useConfiguratorData';
import { useSelection } from './core/data/useSelection';
import './core/styles/configurator.css';
import { DEFAULT_SECTION, SUMMARY_SECTION, isMulti, isOptional, isRequired, hasNoDefault, sectionOf, parentOf } from './customizer.config';
import ShareModal from './core/data/components/ShareModal';
import Modal from './core/data/components/Modal';
import ComparisonTable from './core/data/components/ComparisonTable';
import Tooltip from './core/data/components/Tooltip';
import LoadingScreen from './core/data/components/LoadingScreen';
import { useShareUrlSync, baseGroupOf } from './core/data/shareUrl';
import { addToConfigCart, cartComponentsFromSummary, shopifyVariantForModel, PREPAYMENT_AMOUNT, PREPAYMENT_TYPE, DEFAULT_SHOPIFY_SHOP, DEFAULT_SHOPIFY_VARIANT_ID } from './core/data/shopifyCart';
import { usePreviewGroup } from './core/data/usePreviewGroup';
import { bucketImageSections, mediaUrl, previewModeOf, selectedGroupImages } from './core/data/previewMode';
import { I18nProvider, useResolvedLocale, useT } from './core/i18n';

export interface CustomizerProps {
	configUrl?: string;
	currency?: string;
	locale?: string;
	shopifyShop?: string;
	shopifyVariantId?: string;
}

export default function Customizer(props: CustomizerProps) {
	const locale = useResolvedLocale();
	const configUrl = props.configUrl?.trim() || '';
	const data = useConfiguratorData(configUrl);
	return (
		<I18nProvider locale={locale} copy={data.config?.copy}>
			<CfgCrashGuard>
				<CustomizerApp {...props} configUrl={configUrl} locale={locale} data={data} />
			</CfgCrashGuard>
		</I18nProvider>
	);
}

class CfgCrashGuard extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
	state: { error: Error | null } = { error: null };
	static getDerivedStateFromError(error: Error) {
		return { error };
	}
	render() {
		if (this.state.error) {
			return <div className="cfg-root cfg-page">{this.state.error.message || 'Configurator failed to render.'}</div>;
		}
		return this.props.children;
	}
}

function CustomizerApp({
	currency = 'EUR',
	locale = 'nl-NL',
	shopifyShop = DEFAULT_SHOPIFY_SHOP,
	shopifyVariantId = DEFAULT_SHOPIFY_VARIANT_ID,
	data,
}: CustomizerProps & { data: ConfiguratorDataState }) {
	const t = useT();
	const { config, loading, error } = data;
	const money = useMemo(() => makeFormatters(locale, currency), [locale, currency]);
	const previewLayers = useMemo(() => {
		const layers = config?.preview && 'layers' in config.preview ? config.preview.layers : undefined;
		return layers ?? config?.groups.map((g) => g.id);
	}, [config]);
	const sel = useSelection(config, {
		isMulti,
		noDefault: (g) => hasNoDefault(g),
		previewLayers,
		labels: { fallbackModel: t('fallbackModel') },
	});

	const [section, setSection] = useState<string>(DEFAULT_SECTION);
	const [visited, setVisited] = useState<string[]>([]);
	const [qty, setQty] = useState(1);
	const [modal, setModal] = useState<'share' | null>(null);
	const [reviewOpen, setReviewOpen] = useState(false);
	const pendingScrollGroup = useRef<string | null>(null);
	const [guideFor, setGuideFor] = useState<string | null>(null);
	const [openTooltips, setOpenTooltips] = useState<Record<string, boolean>>({});
	const shareUrl = useShareUrlSync(config, sel, qty);
	const formRef = useRef<HTMLDivElement>(null);
	const previewGroupIds = useMemo(() => (config?.groups || []).map((g) => g.id), [config]);
	const activePreviewGroup = usePreviewGroup(formRef, previewGroupIds, section);
	const tooltipGroup = usePreviewGroup(formRef, previewGroupIds, section, '-40% 0px -55% 0px');

	const baseGroup = config ? baseGroupOf(config) : undefined;

	const filteredGroupOptions = (g: WorkerGroup) => {
		if (!g?.options) return [];
		if (isBaseGroup(config, g)) return anyGroupOptions(g);
		return optionsForModel(g, sel.variantId, config);
	};

	const groupHasOptions = (g: WorkerGroup) => filteredGroupOptions(g).length > 0;

	const groupMatchesSection = (g: WorkerGroup, targetStep: string) =>
		targetStep !== SUMMARY_SECTION && sectionOf(g) === targetStep;

	const contentTabs = useMemo(() => {
		if (!config?.groups?.length) return [{ id: DEFAULT_SECTION, label: t('sectionConfigure') }];
		const tabs: { id: string; label: string }[] = [];
		const seen = new Set<string>();
		const add = (id: string, label: string) => {
			if (!id || id === SUMMARY_SECTION || seen.has(id)) return;
			seen.add(id);
			tabs.push({ id, label: label || t('sectionConfigure') });
		};
		for (const s of config.sections || []) add(s.id, s.label);
		for (const g of config.groups) {
			if (parentOf(g)) continue;
			add(sectionOf(g), String(g.section || g.step || '').trim() || t('sectionConfigure'));
		}
		if (tabs.length === 0) add(DEFAULT_SECTION, t('sectionConfigure'));
		return tabs.filter((sec) =>
			config.groups.some((g) => !parentOf(g) && sectionOf(g) === sec.id && groupHasOptions(g)),
		);
	}, [config, sel.variantId, t]);

	const hasMultipleSteps = config?.hasStepField === true && contentTabs.length > 1;
	const visibleSections = useMemo(
		() => {
			const content = contentTabs.length ? contentTabs : [{ id: DEFAULT_SECTION, label: t('sectionConfigure') }];
			if (!hasMultipleSteps) return content;
			return [...content, { id: SUMMARY_SECTION, label: t('sectionSummary') }];
		},
		[contentTabs, t, hasMultipleSteps],
	);
	const showTabs = hasMultipleSteps;

	useEffect(() => {
		if (visibleSections.length > 0 && !visibleSections.some((s) => s.id === section)) {
			setSection(visibleSections[0]?.id ?? DEFAULT_SECTION);
		}
	}, [visibleSections, section]);

	const topLevelGroups = useMemo(() => {
		if (!config?.groups) return [];
		return config.groups.filter((g) => groupMatchesSection(g, section) && !parentOf(g) && groupHasOptions(g));
	}, [config, section, sel.variantId, sel.selection]);

	const lastPreview = useRef<{ images: string[] }>({ images: [] });

	const activeVariant = useMemo(() => {
		if (!config || !sel.variantId) return undefined;
		return config.variants.find(
			(v) => String(v.id) === sel.variantId || String(v.slug) === sel.variantId || String(v.cmsId || '') === sel.variantId,
		);
	}, [config, sel.variantId]);

	const preview = useMemo(() => {
		if (sel.previewImages?.length) return { images: sel.previewImages };
		const variantImageUrl = mediaUrl(activeVariant?.image || (activeVariant as { fieldData?: { image?: unknown } })?.fieldData?.image);
		if (variantImageUrl) return { images: [variantImageUrl] };
		return { images: lastPreview.current.images };
	}, [sel.previewImages, activeVariant]);

	useEffect(() => {
		if (preview.images.length > 0) lastPreview.current = preview;
	}, [preview]);

	useEffect(() => {
		const el = formRef.current;
		if (!el) return;
		const gid = pendingScrollGroup.current;
		if (gid) {
			pendingScrollGroup.current = null;
			const target = el.querySelector<HTMLElement>(`[data-group-anchor="${gid}"]`);
			if (target) {
				target.scrollIntoView({ block: 'start', behavior: 'smooth' });
				return;
			}
		}
		el.scrollTo({ top: 0 });
	}, [section]);

	const goToCheckout = (): void => {
		if (typeof window === 'undefined') return;
		const variantId = shopifyVariantForModel(sel.variantId, sel.variantId, shopifyVariantId);
		const components = cartComponentsFromSummary(sel.summaryLines);
		const scAdd = (window as Window & { addToConfigCart?: (...args: unknown[]) => unknown }).addToConfigCart;
		const add = (): Promise<{ ok: boolean; checkoutUrl: string | null; error?: string; status?: number; message?: string }> => {
			if (typeof scAdd === 'function') {
				return Promise.resolve(scAdd(variantId, components, PREPAYMENT_TYPE, PREPAYMENT_AMOUNT)).then((data) => {
					const payload = data && typeof data === 'object' ? (data as { checkout_url?: string; checkoutUrl?: string; url?: string }) : null;
					const checkoutUrl =
						(typeof data === 'string' && /^https?:/i.test(data) ? data : String(payload?.checkout_url || payload?.checkoutUrl || payload?.url || '').trim()) ||
						null;
					return { ok: true, checkoutUrl };
				});
			}
			return addToConfigCart(variantId, components, PREPAYMENT_TYPE, PREPAYMENT_AMOUNT, qty);
		};
		void add()
			.then((result) => {
				if (result.checkoutUrl) {
					window.location.assign(result.checkoutUrl);
					return;
				}
				if (result.ok) return;
				alert(result.message || t('unavailable'));
			})
			.catch(() => {
				alert(t('unavailable'));
			});
	};

	if (loading) return <LoadingScreen />;
	if (error || !config) return <div className="cfg-root cfg-page">{error?.message || t('unavailable')}</div>;

	const changeSection = (next: string): void => {
		if (next === section) return;
		setVisited((v) => (v.includes(section) ? v : [...v, section]));
		setSection(next);
	};

	const sectionIndex = visibleSections.findIndex((s) => s.id === section);
	const goNext = () => sectionIndex < visibleSections.length - 1 && changeSection(visibleSections[sectionIndex + 1].id);
	const goPrev = () => sectionIndex > 0 && changeSection(visibleSections[sectionIndex - 1].id);

	const missingRequiredFor = (stepId: string): string[] =>
		config.groups
			.filter((g) => {
				if (!g.required) return false;
				if (!groupMatchesSection(g, stepId)) return false;
				if (!groupHasOptions(g)) return false;
				const value = sel.selection[g.id];
				if (!value) return true;
				if (Array.isArray(value) && value.length === 0) return true;
				return false;
			})
			.map((g) => g.id);

	const currentStepMissing = missingRequiredFor(section);
	const currentStepComplete = currentStepMissing.length === 0;
	const blockedTabIds = visibleSections
		.filter((_, i) => {
			if (i === 0) return false;
			for (let j = 0; j < i; j++) {
				if (visibleSections[j].id === 'summary') continue;
				if (missingRequiredFor(visibleSections[j].id).length > 0) return true;
			}
			return false;
		})
		.map((s) => s.id);
	const firstMissingLabel =
		currentStepMissing.length > 0 ? (config.groups.find((g) => g.id === currentStepMissing[0])?.label ?? '') : '';
	const blockedHint = firstMissingLabel ? t('selectFirst', { label: firstMissingLabel }) : t('fillRequired');

	const scrollToGroup = (groupId: string) => {
		const el = formRef.current?.querySelector<HTMLElement>(`[data-group-anchor="${groupId}"]`);
		if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
		else formRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
	};

	const jumpToGroup = (line: { id: string; groupId?: string }): void => {
		setReviewOpen(false);
		const gid = line.groupId || line.id.split(':')[0];
		const g = config.groups.find((x) => x.id === gid);
		const targetSection = g
			? (visibleSections.find((s) => s.id !== SUMMARY_SECTION && groupMatchesSection(g, s.id))?.id ?? sectionOf(g))
			: DEFAULT_SECTION;
		if (targetSection === section) {
			scrollToGroup(gid);
			return;
		}
		pendingScrollGroup.current = gid;
		changeSection(targetSection === SUMMARY_SECTION ? (visibleSections[0]?.id ?? DEFAULT_SECTION) : targetSection);
	};

	const modelLabel = activeVariant?.label ?? t('fallbackModel');
	const groupsForUi = config.groups.map((g) => {
		const filtered = filteredGroupOptions(g);
		return { ...g, options: { ...g.options, [sel.variantId || '_']: filtered } };
	});
	const guideGroup = guideFor ? config.groups.find((g) => g.id === guideFor) : undefined;
	const guideTitle = guideGroup ? t('guideTitle', { label: guideGroup.label }) : '';
	const guideRows = guideGroup
		? filteredGroupOptions(guideGroup).map((o) => ({ id: o.id, name: o.label, value1: o.value1, value2: o.value2 }))
		: [];
	const isScrollPreview = previewModeOf(config) === 'scroll';
	const imageSections = bucketImageSections(topLevelGroups);

	const groupBlockProps = {
		allGroups: groupsForUi,
		filterOptions: filteredGroupOptions,
		variantId: sel.variantId || '_',
		selection: sel.selection,
		onRadio: (gid: string, id: string) => {
			sel.setRadio(gid, id);
			if (baseGroup && gid === baseGroup.id) {
				sel.setVariant(canonicalModelId(config, id, id));
			}
		},
		onMulti: sel.setMulti,
		money,
		isMulti,
		isOptional,
		isRequired,
		onClearRadio: sel.clearRadio,
		parentOf,
		helpFor: (grp: WorkerGroup) => {
			const helpText = grp.helpText || '';
			if (!helpText && !grp.guide) return undefined;
			return {
				helpText,
				linkLabel: grp.guide ? grp.linkText || t('guideLink') : undefined,
				onClick: grp.guide ? () => setGuideFor(grp.id) : undefined,
			};
		},
	};

	const renderGroup = (g: WorkerGroup) => (
		<GroupBlock
			group={{
				...g,
				options: { ...g.options, [sel.variantId || '_']: filteredGroupOptions(g) },
			}}
			{...groupBlockProps}
		/>
	);

	const summary = (
		<SummaryStep
			title={t('overview')}
			image={mediaUrl(activeVariant?.image)}
			imageAlt={String(activeVariant?.label || '')}
			purchaseDescription={(activeVariant as { fieldData?: Record<string, string> })?.fieldData?.['purchase-description'] || activeVariant?.purchaseDescription}
			lines={sel.summaryLines}
			total={sel.total}
			money={money}
			qty={qty}
			onQtyChange={setQty}
			onLineClick={jumpToGroup}
		/>
	);
	const inlineSummary = !hasMultipleSteps;
	const hero = <Hero title={t('heroTitle')} intro={t('heroIntro')} />;
	const reviewNav = (
		<SecondaryNav
			open={reviewOpen}
			onToggle={setReviewOpen}
			count={sel.summaryLines.length}
			onShare={() => setModal('share')}
		>
			<SummaryTable lines={sel.summaryLines} total={sel.total} formatPrice={money.euro} onLineClick={jumpToGroup} />
		</SecondaryNav>
	);

	return (
		<div className={`cfg-root cfg-page ${isScrollPreview ? 'cfg-page--scroll' : 'cfg-page--stack'}`}>
			{!isScrollPreview && (
				<div className="cfg-page__preview">
					{tooltipGroup ? (
						<PreviewHelpTooltip
							groupId={tooltipGroup}
							groups={config.groups}
							filterOptions={filteredGroupOptions}
							variantId={sel.variantId}
							selection={sel.selection}
							open={!!openTooltips[tooltipGroup]}
							onOpenChange={(o) => setOpenTooltips((prev) => ({ ...prev, [tooltipGroup]: o }))}
						/>
					) : null}
					<Preview
						images={preview.images}
						duration={0}
						transitionKey={activePreviewGroup ?? 'default'}
						transitionIndex={activePreviewGroup && config ? config.groups.findIndex((g) => g.id === activePreviewGroup) : -1}
						alt={modelLabel}
					/>
					{reviewNav}
				</div>
			)}

			<div className="cfg-page__form" ref={formRef}>
				{isScrollPreview ? reviewNav : null}
				{!isScrollPreview && section !== SUMMARY_SECTION && section === visibleSections[0]?.id ? hero : null}

				{showTabs && (
					<div className="cfg-page__tabs">
						<TabBar
							tabs={visibleSections}
							value={section}
							onChange={changeSection}
							completedIds={visited}
							blockedIds={blockedTabIds}
							blockedHint={blockedHint}
							onBlockedClick={() => currentStepMissing[0] && scrollToGroup(currentStepMissing[0])}
						/>
					</div>
				)}

				{section !== SUMMARY_SECTION &&
					(isScrollPreview ? (
						<ScrollSections
							sections={imageSections}
							alt={modelLabel}
							imagesFor={(g) => selectedGroupImages(g, sel.variantId || '_', sel.selection, filteredGroupOptions(g))}
							renderGroup={renderGroup}
							header={section === visibleSections[0]?.id ? hero : null}
							footer={inlineSummary ? summary : null}
						/>
					) : (
						<div className="cfg-page__groups">
							{topLevelGroups.map((g) => renderGroup(g))}
							{inlineSummary ? summary : null}
						</div>
					))}

				{hasMultipleSteps && section === SUMMARY_SECTION && <div className="cfg-page__groups">{summary}</div>}

				<CheckoutNav
					price={sel.total}
					subtext={t('shippingLead')}
					formatPrice={money.euro}
					primaryDisabled={section !== SUMMARY_SECTION && !currentStepComplete}
					primaryBlockedHint={blockedHint}
					onPrimaryBlockedClick={() => currentStepMissing[0] && scrollToGroup(currentStepMissing[0])}
					onPrevious={sectionIndex > 0 ? goPrev : undefined}
					{...(hasMultipleSteps && section !== SUMMARY_SECTION ? { onNext: goNext } : { onAddToCart: goToCheckout })}
				/>
			</div>

			{guideGroup && (
				<Modal open onClose={() => setGuideFor(null)} ariaLabel={guideTitle}>
					<div className="cfg-modal__content">
						<div className="cfg-modal__header">
							<p className="cfg-modal__title">{guideTitle}</p>
						</div>
						{guideRows.length > 0 && (
							<ComparisonTable
								columns={[guideGroup.label, guideGroup.guideColumn1 || '', guideGroup.guideColumn2 || '']}
								rows={guideRows}
							/>
						)}
						{guideGroup.note ? <p className="cfg-modal__note">{guideGroup.note}</p> : null}
					</div>
				</Modal>
			)}

			<ShareModal open={modal === 'share'} url={shareUrl || ''} onClose={() => setModal(null)} />
		</div>
	);
}

function PreviewHelpTooltip({
	groupId,
	groups,
	filterOptions,
	variantId,
	selection,
	open,
	onOpenChange,
}: {
	groupId: string;
	groups: WorkerGroup[];
	filterOptions: (g: WorkerGroup) => WorkerGroup['options'][string];
	variantId: string;
	selection: Selection;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const g = groups.find((x) => x.id === groupId);
	if (!g) return null;
	const groupOpts = filterOptions(g);
	const selected = selectedOptions({ ...g, options: { ...g.options, [variantId]: groupOpts } }, variantId, selection);
	const picked = selected.find((o) => o.helpText);
	if (!picked?.helpText) return null;
	return (
		<div className={`cfg-preview__tooltip cfg-preview__tooltip--${groupId}`}>
			<Tooltip title={picked.label} text={picked.helpText} open={open} onOpenChange={onOpenChange} />
		</div>
	);
}
