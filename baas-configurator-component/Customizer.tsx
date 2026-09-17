'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import SummaryTable from './core/data/components/SummaryTable';
import SecondaryNav from './core/data/components/SecondaryNav';
import CheckoutNav from './core/data/components/CheckoutNav';
import Preview from './core/data/components/Preview';
import Hero from './core/data/components/Hero';
import ConfiguratorGroup from './core/data/components/ConfiguratorGroup';
import SummaryStep from './core/data/components/SummaryStep';
import { TabBar } from './core/data/components/Tab';
import {
	useConfiguratorData,
	makeFormatters,
	canonicalModelId,
	optionsForModel,
	anyGroupOptions,
	selectedOptions,
	withFamiliesGroup,
} from './core/data/useConfiguratorData';
import { useSelection } from './core/data/useSelection';
import './core/styles/configurator.css';
import {
	SECTIONS,
	PREVIEW_GROUPS,
	PREVIEW_TOOLTIP_GROUPS,
	PREVIEW_FULLBLEED,
	PREVIEW_LAYERS,
	isMulti,
	isOptional,
	isRequired,
	hasNoDefault,
	sectionOf,
	parentOf,
	PARENT_OPTION_FILTER,
} from './customizer.config';
import { themeToCssVars } from './core/theme';
import { themeFor } from './brands';
import ShareModal from './core/data/components/ShareModal';
import Modal from './core/data/components/Modal';
import ComparisonTable from './core/data/components/ComparisonTable';
import Tooltip from './core/data/components/Tooltip';
import LeaseModal from './core/data/components/LeaseModal';
import LoadingScreen from './core/data/components/LoadingScreen';
import SaveModal from './core/data/components/SaveModal';
import {
	useShareUrlSync,
	parseConfiguratorSearch,
	modeFromSearch,
	familyFromSearch,
	leasePathFromSearch,
	leasePathFromState,
} from './core/data/shareUrl';
import { addToConfigCart, cartComponentsFromSummary, shopifyVariantForModel, PREPAYMENT_AMOUNT, PREPAYMENT_TYPE, DEFAULT_SHOPIFY_SHOP, DEFAULT_SHOPIFY_VARIANT_ID } from './core/data/shopifyCart';
import { usePreviewGroup } from './core/data/usePreviewGroup';
import { I18nProvider, useResolvedLocale, useT } from './core/i18n';

export interface CustomizerProps {
	configUrl?: string;
	submitUrl?: string;
	currency?: string;
	locale?: string;
	brand?: string;
	/** Shopify hostname, e.g. baas-cycling-4hxnyg8k.myshopify.com */
	shopifyShop?: string;
	/** Shopify product variant id used as the cart placeholder. */
	shopifyVariantId?: string;
}

export default function Customizer(props: CustomizerProps) {
	const locale = useResolvedLocale();
	return (
		<I18nProvider locale={locale}>
			<CustomizerApp {...props} locale={locale} />
		</I18nProvider>
	);
}

function CustomizerApp({
	configUrl = 'https://baascycling-v2.baascycling.workers.dev/config',
	submitUrl = '',
	currency = 'EUR',
	locale = 'nl-NL',
	brand = 'baas',
	shopifyShop = DEFAULT_SHOPIFY_SHOP,
	shopifyVariantId = DEFAULT_SHOPIFY_VARIANT_ID,
}: CustomizerProps) {
	const t = useT();
	const { config: fetchedConfig, loading, error } = useConfiguratorData(configUrl);
	const config = useMemo(() => withFamiliesGroup(fetchedConfig, { families: t('chooseYourModel') }), [fetchedConfig, t]);
	const money = useMemo(() => makeFormatters(locale, currency), [locale, currency]);
	const themeVars = useMemo(() => themeToCssVars(themeFor(brand)), [brand]);
	const sel = useSelection(config, {
		isMulti,
		noDefault: (g) => hasNoDefault(g),
		previewLayers: PREVIEW_LAYERS,
		labels: {
			fallbackModel: t('fallbackModel'),
			modelEssential: t('modelEssential'),
			modelFoundation: t('modelFoundation'),
		},
	});

	useEffect(() => {
		if (typeof document === 'undefined') return;
		const linkId = 'baas-configurator-styles';
		const stale = document.getElementById(linkId);
		if (stale) stale.remove();
	}, []);

	const [mode, setMode] = useState<'essentials' | 'signature'>(() => {
		if (typeof window === 'undefined') return 'signature';
		return modeFromSearch(window.location.search);
	});
	const [family, setFamily] = useState<'aero' | 'gravel' | null>(() => {
		if (typeof window === 'undefined') return null;
		return familyFromSearch(window.location.search);
	});
	const [familyLocked] = useState(() => {
		if (typeof window === 'undefined') return false;
		return familyFromSearch(window.location.search) != null;
	});
	const [buildType, setBuildType] = useState<'complete' | 'frameset'>('complete');
	const [section, setSection] = useState<string>(SECTIONS[0].id);
	const [visited, setVisited] = useState<string[]>([]);
	const [qty, setQty] = useState(1);
	const [modal, setModal] = useState<'save' | 'share' | 'lease' | null>(null);
	const [reviewOpen, setReviewOpen] = useState(false);
	const pendingScrollGroup = useRef<string | null>(null);
	const [guideFor, setGuideFor] = useState<string | null>(null);
	const [openTooltips, setOpenTooltips] = useState<Record<string, boolean>>({});
	const shareUrl = useShareUrlSync(config, sel, isMulti, mode, family, qty);
	const formRef = useRef<HTMLDivElement>(null);
	const activePreviewGroup = usePreviewGroup(formRef, PREVIEW_GROUPS, section);
	const tooltipGroup = usePreviewGroup(formRef, [...PREVIEW_TOOLTIP_GROUPS], section, '-40% 0px -55% 0px');

	const BUILD_TYPE_MAP: Record<string, { id: string; slug: string }> = {
		'6a842334f38f81852631a98d': { id: '6a842334f38f81852631a98d', slug: 'novel-aero' },
		'6a8423470118b7edf2ee2963': { id: '6a8423470118b7edf2ee2963', slug: 'novel-gravel' },
		'6a842356bb3496066001387f': { id: '6a842356bb3496066001387f', slug: 'novel-aero-frameset' },
		'6a842360b3f9bb903f657e07': { id: '6a842360b3f9bb903f657e07', slug: 'novel-gravel-frameset' },
		'novel-aero': { id: '6a842334f38f81852631a98d', slug: 'novel-aero' },
		'novel-gravel': { id: '6a8423470118b7edf2ee2963', slug: 'novel-gravel' },
		'novel-aero-frameset': { id: '6a842356bb3496066001387f', slug: 'novel-aero-frameset' },
		'novel-gravel-frameset': { id: '6a842360b3f9bb903f657e07', slug: 'novel-gravel-frameset' },
	};

	useEffect(() => {
		if (typeof window === 'undefined') return;
		setMode(modeFromSearch(window.location.search));
		const f = familyFromSearch(window.location.search);
		if (f) setFamily(f);
	}, []);

	const [initialUrlModel] = useState(() => {
		if (typeof window === 'undefined') return '';
		const params = parseConfiguratorSearch(window.location.search);
		return params.get('m') || params.get('model') || '';
	});
	const [initialUrlEssential] = useState(() => {
		if (typeof window === 'undefined') return '';
		return parseConfiguratorSearch(window.location.search).get('essentials') || '';
	});

	const isModelPicker = (g: { id?: string }) =>
		g.id === 'families' || g.id === 'buildTypes' || g.id === 'build-types' || g.id === 'essentials';

	const essentialsOptions = (): any[] => {
		if (!config) return [];
		const fromLegacy = anyGroupOptions(config.groups.find((g: any) => g.id === 'essentials'));
		if (fromLegacy.length > 0) return fromLegacy;
		return anyGroupOptions(config.groups.find((g: any) => g.id === 'buildTypes' || g.id === 'build-types')).filter(
			(o: any) => !!o.essential,
		);
	};

	const familyOptionFor = (key: string | undefined) => {
		if (!config || !key) return undefined;
		const opts = anyGroupOptions(config.groups.find((g: any) => g.id === 'families'));
		return opts.find(
			(o: any) => o.id === key || o.slug === key || o.cmsId === key || String(o.slug || o.id).toLowerCase() === key.toLowerCase(),
		);
	};

	const matchesEssentialFamily = (o: any, familyKey: string | null) => {
		if (!familyKey) return false;
		const famOpt = familyOptionFor(familyKey);
		const slug = String(famOpt?.slug || famOpt?.id || familyKey).toLowerCase();
		const cmsId = String(famOpt?.cmsId || '');
		return (
			String(o.familySlug || '').toLowerCase() === slug ||
			String(o.family || '') === cmsId ||
			String(o.family || '') === familyKey ||
			String(o.familySlug || '').toLowerCase() === familyKey.toLowerCase()
		);
	};

	const isEssentialId = (id: string | undefined) => {
		if (!config || !id) return false;
		const canonical = canonicalModelId(config, id);
		const variant = (config.variants as any[]).find(
			(v) => String(v.id) === canonical || String(v.slug) === canonical || String(v.cmsId) === id,
		);
		if (variant) return !!variant.essential;
		const buildGroup = config.groups.find((g: any) => g.id === 'buildTypes' || g.id === 'build-types');
		const opts = buildGroup ? Object.values(buildGroup.options || {}).flat() : [];
		return opts.some((o: any) => !!o.essential && (o.id === id || o.id === canonical || o.slug === canonical));
	};

	const modelLocked = useMemo(() => {
		if (!config) return false;
		if (mode === 'essentials') {
			const keys = [initialUrlModel, initialUrlEssential].filter(Boolean);
			if (keys.length === 0) return false;
			return essentialsOptions().some((o: any) => keys.some((k) => o.id === k || o.slug === k || o.variantSlug === k || o.cmsId === k));
		}
		if (!initialUrlModel) return false;
		const key = String(initialUrlModel);
		const inVariants = (config.variants as any[]).some(
			(v) => String(v.id) === key || String(v.slug) === key || String(v.cmsId || '') === key,
		);
		if (inVariants) return true;
		return anyGroupOptions(config.groups.find((g: any) => g.id === 'buildTypes' || g.id === 'build-types')).some(
			(o: any) => o.id === key || o.slug === key || o.cmsId === key,
		);
	}, [config, initialUrlModel, initialUrlEssential, mode]);

	const matchesFamily = (id: string | undefined, label?: string) => {
		if (!family) return true;
		const hay = `${id || ''} ${label || ''}`.toLowerCase();
		return family === 'gravel' ? hay.includes('gravel') : hay.includes('aero');
	};

	const selectedEssentialId = String(sel.selection['essentials'] || '');
	const selectedBuildId = String(sel.selection['buildTypes'] || sel.selection['build-types'] || '');
	const hasEssentialsGroup = anyGroupOptions(config?.groups?.find((g: any) => g.id === 'essentials')).length > 0;
	const hasEssentialModel = Boolean(
		selectedEssentialId ||
		(mode === 'essentials' && modelLocked) ||
		(mode === 'essentials' && selectedBuildId && isEssentialId(selectedBuildId)),
	);

	const familySlugFromSelection = (): 'aero' | 'gravel' | null => {
		const raw = String(sel.selection['families'] || family || '');
		if (!raw) return null;
		const slug = String(familyOptionFor(raw)?.slug || raw).toLowerCase();
		if (slug === 'gravel' || slug.includes('gravel')) return 'gravel';
		if (slug === 'aero' || slug.includes('aero')) return 'aero';
		return null;
	};

	// Active model = selected Build Type / Essential slug (e.g. novel-aero), never a short alias like "aero"
	const activeVariantId = useMemo(() => {
		if (!config) return 'novel-aero';

		const selectedBuild = sel.selection['essentials'] || sel.selection['buildTypes'] || sel.selection['build-types'];
		const fromSelection = selectedBuild ? canonicalModelId(config, String(selectedBuild)) : '';
		const fromUrl = initialUrlModel ? canonicalModelId(config, initialUrlModel) : '';
		const fromState = sel.variantId ? canonicalModelId(config, sel.variantId) : '';

		const allowed = (id: string) => {
			if (mode === 'essentials' ? !isEssentialId(id) : isEssentialId(id)) return false;
			return matchesFamily(id);
		};

		if (mode === 'essentials') {
			if (fromUrl && modelLocked) return fromUrl;
			if (fromSelection) return fromSelection;
			return '';
		}

		if (fromSelection && allowed(fromSelection)) return fromSelection;
		if (fromUrl && (modelLocked || allowed(fromUrl))) return fromUrl;
		if (fromState && allowed(fromState)) return fromState;

		if (family === 'gravel') {
			return buildType === 'frameset' ? 'novel-gravel-frameset' : 'novel-gravel';
		}
		if (family === 'aero') {
			return buildType === 'frameset' ? 'novel-aero-frameset' : 'novel-aero';
		}
		return 'novel-aero';
	}, [mode, family, buildType, sel.variantId, sel.selection, config, initialUrlModel, modelLocked]);

	useEffect(() => {
		if (activeVariantId && activeVariantId !== sel.variantId) {
			sel.setVariant(activeVariantId);
			return;
		}
		if (mode === 'essentials' && !activeVariantId && sel.variantId) {
			sel.setVariant('');
		}
	}, [activeVariantId, sel.variantId, mode]);

	useEffect(() => {
		if (!config || modelLocked) return;
		if (mode === 'essentials') {
			const current = String(sel.selection['essentials'] || sel.selection['buildTypes'] || sel.selection['build-types'] || '');
			if (!current) return;
			const opt = essentialsOptions().find((o: any) => o.id === current || o.slug === current || o.variantSlug === current);
			const familyKey = familySlugFromSelection();
			if (opt && familyKey && !matchesEssentialFamily(opt, familyKey) && !matchesFamily(String(opt.id || opt.slug || ''), opt.label)) {
				sel.clearRadio('essentials');
				sel.clearRadio('buildTypes');
				if (sel.selection['build-types']) sel.clearRadio('build-types');
			}
			return;
		}
		const current = String(sel.selection['buildTypes'] || sel.selection['build-types'] || '');
		if (!current) return;
		if (initialUrlModel) {
			const urlCanon = canonicalModelId(config, initialUrlModel);
			const curCanon = canonicalModelId(config, current);
			if (current === initialUrlModel || curCanon === urlCanon) return;
		}
		const allowed = !isEssentialId(current) && matchesFamily(current);
		if (!allowed) {
			sel.clearRadio('buildTypes');
			if (sel.selection['build-types']) sel.clearRadio('build-types');
		}
	}, [
		mode,
		family,
		config,
		modelLocked,
		initialUrlModel,
		sel.selection['essentials'],
		sel.selection['buildTypes'],
		sel.selection['build-types'],
		sel.selection['families'],
	]);

	useEffect(() => {
		if (!config || mode !== 'essentials' || !family) return;
		if (sel.selection['families']) return;
		const opt = familyOptionFor(family);
		sel.setRadio('families', String(opt?.id || family));
	}, [config, mode, family, sel.selection['families']]);

	useEffect(() => {
		const raw = String(sel.selection['families'] || '');
		if (!raw) return;
		const slug = String(familyOptionFor(raw)?.slug || raw).toLowerCase();
		if ((slug === 'gravel' || slug.includes('gravel')) && family !== 'gravel') setFamily('gravel');
		else if ((slug === 'aero' || slug.includes('aero')) && family !== 'aero') setFamily('aero');
	}, [sel.selection['families']]);

	const activeVariant = useMemo(() => {
		if (!config || !sel.variantId) return undefined;
		return (config.variants as any[]).find(
			(v) => String(v.id) === sel.variantId || String(v.slug) === sel.variantId || String(v.slug ?? '').includes(sel.variantId),
		);
	}, [config, sel.variantId]);

	const mediaUrl = (raw: unknown): string => {
		if (!raw) return '';
		if (typeof raw === 'string') return raw;
		if (Array.isArray(raw)) return mediaUrl(raw[0]);
		if (typeof raw === 'object' && raw && 'url' in raw) return String((raw as { url?: unknown }).url || '');
		return '';
	};

	const essentialModelImage = useMemo(() => {
		if (mode !== 'essentials') return '';
		const keys = [sel.variantId, selectedEssentialId, selectedBuildId].filter(Boolean);
		const opt = essentialsOptions().find((o: any) =>
			keys.some((k) => o.id === k || o.slug === k || o.variantSlug === k || o.cmsId === k),
		);
		return (
			mediaUrl(activeVariant?.image) ||
			mediaUrl((activeVariant as any)?.fieldData?.image) ||
			mediaUrl(opt?.image) ||
			mediaUrl(opt?.innerImage)
		);
	}, [mode, activeVariant, sel.variantId, selectedEssentialId, selectedBuildId, config]);

	const filteredGroupOptions = (g: any) => {
		if (!g?.options) return [];
		const isPicker = g.id === 'families' || g.id === 'essentials' || g.id === 'buildTypes' || g.id === 'build-types';
		const selectedBuild = String(
			sel.selection['essentials'] || sel.selection['buildTypes'] || sel.selection['build-types'] || sel.variantId || activeVariantId || '',
		);
		const modelId =
			mode === 'essentials'
				? selectedBuild
					? canonicalModelId(config, selectedBuild)
					: ''
				: canonicalModelId(config, selectedBuild || 'novel-aero');
		let opts = isPicker ? anyGroupOptions(g) : optionsForModel(g, modelId, config);

		if (g.id === 'families') {
			return mode === 'essentials' && !modelLocked && !familyLocked ? opts : [];
		}

		if (g.id === 'essentials') {
			if (mode !== 'essentials' || !hasEssentialsGroup) return [];
			const familyKey = familySlugFromSelection();
			if (!familyKey) return [];
			return opts.filter((o: any) => matchesEssentialFamily(o, familyKey) || matchesFamily(String(o.id || o.slug || ''), o.label));
		}

		if (g.id === 'buildTypes' || g.id === 'build-types') {
			if (mode === 'essentials') {
				if (hasEssentialsGroup) return [];
				const familyKey = familySlugFromSelection();
				if (!familyKey) return [];
				return opts.filter(
					(o: any) => !!o.essential && (matchesEssentialFamily(o, familyKey) || matchesFamily(String(o.id || o.slug || ''), o.label)),
				);
			}
			opts = opts.filter((o: any) => !o.essential);
			if (family) {
				opts = opts.filter((o: any) => matchesFamily(String(o.id || o.slug || ''), o.label));
			}
			return opts;
		}

		if (mode === 'essentials' && !hasEssentialModel) return [];

		if (PARENT_OPTION_FILTER.includes(g.id)) {
			const parentId = parentOf(g);
			const parentSel = parentId ? sel.selection[parentId] : undefined;
			const parentOptionId = String(Array.isArray(parentSel) ? parentSel[0] : parentSel || '');
			if (!parentOptionId) return [];
			return anyGroupOptions(g).filter(
				(o: any) => Array.isArray(o.availableOnRefs) && o.availableOnRefs.some((ref: string) => String(ref) === parentOptionId),
			);
		}

		const mapped = BUILD_TYPE_MAP[modelId];
		const aliases = new Set([modelId, mapped?.id, mapped?.slug].filter(Boolean).map((v) => String(v).toLowerCase()));
		const hasRefs = opts.some((o: any) => Array.isArray(o.availableOnRefs) && o.availableOnRefs.length > 0);
		if (!hasRefs) return opts;

		return opts.filter((o: any) =>
			o.availableOnRefs.some((ref: string) => {
				const r = String(ref).toLowerCase();
				return aliases.has(r) || aliases.has(BUILD_TYPE_MAP[r]?.slug || '') || aliases.has(BUILD_TYPE_MAP[r]?.id || '');
			}),
		);
	};

	useEffect(() => {
		if (!config || mode === 'essentials') return;
		const g = config.groups.find((x: any) => x.id === 'buildTypes' || x.id === 'build-types');
		if (!g) return;
		const opts = filteredGroupOptions(g).filter((o: any) => !o.outOfStock);
		if (opts.length === 0) return;

		const current = String(sel.selection['buildTypes'] || sel.selection['build-types'] || '');
		const currentOk = !!current && opts.some((o: any) => o.id === current || o.slug === current);
		if (currentOk) return;

		const urlKey = String(initialUrlModel || '');
		const fromUrl = urlKey ? opts.find((o: any) => o.id === urlKey || o.slug === urlKey || o.cmsId === urlKey) : undefined;
		const pick = fromUrl || opts[0];
		if (!pick) return;
		const id = String(pick.id || pick.slug);
		sel.setRadio('buildTypes', id);
		sel.setVariant(String(pick.slug || pick.id));
	}, [config, mode, family, initialUrlModel, sel.selection['buildTypes'], sel.selection['build-types']]);

	const groupHasOptions = (g: any) => {
		const opts = filteredGroupOptions(g);
		return Array.isArray(opts) && opts.length > 0;
	};

	// Helper to identify if a group belongs to the current step (handles raw Webflow IDs & text)
	const groupMatchesSection = (g: any, targetStep: string) => {
		const rawSec = String(sectionOf(g) || g.section || '')
			.toLowerCase()
			.trim();

		// Match step-1 (Ontwerp)
		if (targetStep === 'step-1') {
			return (
				rawSec === 'step-1' ||
				rawSec === 'step1' ||
				rawSec === 'your-bike' ||
				rawSec.includes('13141d61') || // Handles Webflow raw CMS item ID for Step 1
				rawSec.includes('ontwerp')
			);
		}

		// Match step-2 (Onderdelen). 4b1a31a0 is the CMS Option id for "Step 2".
		if (targetStep === 'step-2') {
			return rawSec === 'step-2' || rawSec === 'step2' || rawSec.includes('4b1a31a0') || rawSec.includes('onderdelen');
		}

		// Match step-3 (Accessoires). 7e43bbdf is the CMS Option id for "Step 3".
		if (targetStep === 'step-3') {
			return rawSec === 'step-3' || rawSec === 'step3' || rawSec.includes('7e43bbdf') || rawSec.includes('accessoires');
		}

		return rawSec === targetStep;
	};

	// Calculate visible sections dynamically
	const visibleSections = useMemo(() => {
		const defs =
			!config?.groups || config.groups.length === 0
				? SECTIONS
				: mode === 'essentials' && !hasEssentialModel
					? SECTIONS.filter((s) => s.id === 'step-1')
					: SECTIONS.filter((sec) => {
							if (sec.id === 'summary') return true;
							return config.groups.some((g: any) => {
								if (parentOf(g)) return false;
								if (g.id === 'families' && (mode !== 'essentials' || modelLocked || familyLocked)) return false;
								if (modelLocked && isModelPicker(g)) return false;
								if (mode !== 'essentials' && g.id === 'essentials') return false;
								if (mode === 'essentials' && (g.id === 'buildTypes' || g.id === 'build-types') && hasEssentialsGroup) {
									return false;
								}
								if (mode === 'essentials' && !isModelPicker(g) && !hasEssentialModel) return false;
								return groupMatchesSection(g, sec.id) && groupHasOptions(g);
							});
						});
		return defs.map((sec) => ({ id: sec.id, label: t(sec.labelKey) }));
	}, [config?.groups, sel.variantId, sel.selection, modelLocked, familyLocked, mode, family, hasEssentialModel, t]);

	useEffect(() => {
		if (mode === 'essentials' && !hasEssentialModel) {
			if (section !== 'step-1') setSection('step-1');
			return;
		}
		if (visibleSections.length > 0 && !visibleSections.some((s) => s.id === section)) {
			setSection(visibleSections[0]?.id ?? 'step-1');
		}
	}, [visibleSections, section, mode, hasEssentialModel]);

	const topLevelGroups = useMemo(() => {
		if (!config?.groups) return [];
		const hasEssentialsGroup = anyGroupOptions(config.groups.find((x: any) => x.id === 'essentials')).length > 0;
		return config.groups.filter((g: any) => {
			if (g.id === 'families' && (mode !== 'essentials' || modelLocked || familyLocked)) return false;
			if (mode === 'essentials' && (g.id === 'buildTypes' || g.id === 'build-types') && hasEssentialsGroup) return false;
			if (mode !== 'essentials' && g.id === 'essentials') return false;
			if (isModelPicker(g) && modelLocked) return false;
			if (section === 'step-1' && isModelPicker(g) && !modelLocked) {
				if (g.id === 'families') return mode === 'essentials' && !familyLocked;
				if (g.id === 'essentials') return !!familySlugFromSelection() && groupHasOptions(g);
				if (g.id === 'buildTypes' || g.id === 'build-types') {
					return mode === 'essentials' ? !!familySlugFromSelection() && groupHasOptions(g) : true;
				}
				return true;
			}
			if (mode === 'essentials' && !hasEssentialModel) return false;
			return groupMatchesSection(g, section) && !parentOf(g) && groupHasOptions(g);
		});
	}, [config?.groups, section, sel.variantId, sel.selection, modelLocked, familyLocked, mode, family, hasEssentialModel]);

	// Live preview stack calculation
	const lastPreview = useRef<{ images: string[]; full: boolean }>({ images: [], full: true });
	const preview = useMemo(() => {
		if (essentialModelImage) {
			return { images: [essentialModelImage], full: true };
		}
		if (sel.previewImages && sel.previewImages.length > 0) {
			return { images: sel.previewImages, full: true };
		}
		const rawImg = (activeVariant as any)?.image || (activeVariant as any)?.fieldData?.image;
		const variantImageUrl = mediaUrl(rawImg);

		if (variantImageUrl) {
			return { images: [variantImageUrl], full: true };
		}

		return { images: [], full: true };
	}, [essentialModelImage, sel.previewImages, activeVariant]);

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
		if (el.scrollHeight <= el.clientHeight + 1 && typeof window !== 'undefined') {
			const top = el.getBoundingClientRect().top + window.scrollY;
			if (window.scrollY > top) window.scrollTo({ top });
		}
	}, [section]);

	const leaseHref = useMemo(() => {
		if (config && sel.variantId) {
			return leasePathFromState(config, sel.variantId, sel.selection, mode, family, qty);
		}
		const search = typeof window !== 'undefined' ? window.location.search : '';
		return leasePathFromSearch(search);
	}, [config, shareUrl, sel.selection, sel.variantId, mode, family, qty]);

	const shopifyModelKey = String(
		sel.selection['essentials'] || sel.selection['buildTypes'] || sel.selection['build-types'] || sel.variantId || '',
	);

	const goToCheckout = (): void => {
		if (typeof window === 'undefined') return;
		const variantId = shopifyVariantForModel(shopifyModelKey, sel.variantId, shopifyVariantId);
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
				if (result.error === 'missing_backend') {
					alert('De winkelwagen-koppeling is nog niet actief. window.SC_BACKEND ontbreekt op deze pagina.');
					return;
				}
				if (result.error === 'missing_store_key') {
					alert('De winkelwagen-koppeling is nog niet actief. window.SC_STORE_KEY ontbreekt op deze pagina.');
					return;
				}
				if (result.error === 'network') {
					alert('De winkelwagen reageert niet (netwerk of CORS). Controleer SC_BACKEND in de console.');
					return;
				}
				alert(
					result.message
						? `${result.message} (${result.status})`
						: result.status
							? `De configuratie kon niet aan de winkelwagen worden toegevoegd (${result.status}).`
							: 'De configuratie kon niet aan de winkelwagen worden toegevoegd.',
				);
			})
			.catch(() => {
				alert('De configuratie kon niet aan de winkelwagen worden toegevoegd.');
			});
	};

	// 3. Conditional Returns (Must come LAST)
	if (loading) return <LoadingScreen logoUrl={themeFor(brand).logo} />;
	if (error || !config) return <div className="cfg-root cfg-page">{t('unavailable')}</div>;

	const previewImages = preview.images;

	const changeSection = (next: string): void => {
		if (next === section) return;
		setVisited((v) => (v.includes(section) ? v : [...v, section]));
		setSection(next);
	};

	const sectionIndex = visibleSections.findIndex((s) => s.id === section);
	const goNext = () => sectionIndex < visibleSections.length - 1 && changeSection(visibleSections[sectionIndex + 1].id);
	const goPrev = () => sectionIndex > 0 && changeSection(visibleSections[sectionIndex - 1].id);

	/** Groups in a section whose required field is unmet (no selection, or an out-of-stock-only match). */
	const missingRequiredFor = (stepId: string): string[] => {
		if (!config?.groups) return [];
		return config.groups
			.filter((g: any) => {
				if (!g.required) return false;
				if (modelLocked && isModelPicker(g)) return false;
				if (g.id === 'families' && (mode !== 'essentials' || modelLocked || familyLocked)) return false;
				if (mode !== 'essentials' && g.id === 'essentials') return false;
				if (mode === 'essentials' && (g.id === 'buildTypes' || g.id === 'build-types') && hasEssentialsGroup) return false;
				if (!groupMatchesSection(g, stepId)) return false;
				if (!groupHasOptions(g)) return false;
				const sel_ = sel.selection[g.id];
				if (!sel_) return true;
				if (Array.isArray(sel_) && sel_.length === 0) return true;
				return false;
			})
			.map((g: any) => g.id);
	};

	const currentStepMissing = missingRequiredFor(section);
	const currentStepComplete = currentStepMissing.length === 0;

	/** Ids of future steps that are blocked because a preceding step is incomplete. */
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
		currentStepMissing.length > 0 ? ((config.groups.find((g: any) => g.id === currentStepMissing[0]) as any)?.label ?? '') : '';
	const blockedHint = firstMissingLabel ? t('selectFirst', { label: firstMissingLabel }) : t('fillRequired');

	const scrollToGroup = (groupId: string) => {
		const el = formRef.current?.querySelector<HTMLElement>(`[data-group-anchor="${groupId}"]`);
		if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
		else formRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
	};

	const jumpToGroup = (line: { id: string; groupId?: string }): void => {
		setReviewOpen(false);
		const gid = line.groupId || (line.id === 'model-base' ? 'buildTypes' : line.id.split(':')[0]);
		const g = config.groups.find((x) => x.id === gid);
		const targetSection = g
			? (visibleSections.find((s) => s.id !== 'summary' && groupMatchesSection(g, s.id))?.id ?? sectionOf(g))
			: 'step-1';
		if (targetSection === 'summary') {
			changeSection('step-1');
			pendingScrollGroup.current = gid;
			return;
		}
		if (targetSection === section) {
			scrollToGroup(gid);
			return;
		}
		pendingScrollGroup.current = gid;
		changeSection(targetSection);
	};

	const modelLabel = activeVariant?.name ?? activeVariant?.label ?? t('fallbackModel');
	const modelKey = canonicalModelId(
		config,
		String(
			sel.selection['essentials'] ||
				sel.selection['buildTypes'] ||
				sel.selection['build-types'] ||
				sel.variantId ||
				activeVariantId ||
				'novel-aero',
		),
	);
	const groupsForUi = (config.groups || []).map((g: any) => {
		const filtered = filteredGroupOptions(g);
		return {
			...g,
			options: {
				...g.options,
				[sel.variantId]: filtered,
				[modelKey]: filtered,
			},
		};
	});
	const guideGroup = guideFor ? config.groups.find((g) => g.id === guideFor) : undefined;
	const guideTitle = guideGroup ? t('guideTitle', { label: guideGroup.label }) : '';
	const guideRows = guideGroup
		? filteredGroupOptions(guideGroup).map((o: any) => ({
				id: o.id,
				name: o.label,
				value1: o.value1,
				value2: o.value2,
			}))
		: [];

	return (
		<div className="cfg-root cfg-page" style={themeVars}>
			{/* ---------- Left: Preview + Build Review ---------- */}
			<div className="cfg-page__preview">
				{tooltipGroup &&
					(() => {
						const g = config.groups.find((x) => x.id === tooltipGroup);
						if (!g) return null;
						const groupOpts = filteredGroupOptions(g);
						const selected = selectedOptions({ ...g, options: { ...g.options, [sel.variantId]: groupOpts } }, sel.variantId, sel.selection);
						const picked = selected.find((o) => o.helpText);
						if (!picked?.helpText) return null;
						return (
							<div className={`cfg-preview__tooltip cfg-preview__tooltip--${tooltipGroup}`}>
								<Tooltip
									title={picked.label}
									text={picked.helpText}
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
					alt={t('configuredBike')}
				/>
				<SecondaryNav
					open={reviewOpen}
					onToggle={setReviewOpen}
					count={sel.summaryLines.length}
					onSave={() => setModal('save')}
					onShare={() => setModal('share')}
				>
					<SummaryTable lines={sel.summaryLines} total={sel.total} formatPrice={money.euro} onLineClick={jumpToGroup} />
				</SecondaryNav>
			</div>

			{/* ---------- Right: Form ---------- */}
			<div className="cfg-page__form" ref={formRef}>
				{section === 'step-1' && <Hero title={t('heroTitle')} intro={t('heroIntro')} />}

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

				<div className="cfg-page__groups">
					{section !== 'summary' &&
						topLevelGroups.map((g) => (
							<div
								key={g.id}
								data-group-anchor={g.id}
								{...(PREVIEW_TOOLTIP_GROUPS.includes(g.id as (typeof PREVIEW_TOOLTIP_GROUPS)[number])
									? { 'data-preview-group': g.id }
									: {})}
							>
								<ConfiguratorGroup
									group={{
										...g,
										label: mode === 'essentials' && (g.id === 'buildTypes' || g.id === 'build-types') ? t('chooseEssentialModel') : g.label,
										layout:
											g.id === 'families' ||
											g.id === 'essentials' ||
											(mode === 'essentials' && (g.id === 'buildTypes' || g.id === 'build-types'))
												? 'grid-2'
												: g.layout,
										options: {
											...g.options,
											[sel.variantId]: filteredGroupOptions(g).map((o: any) =>
												PREVIEW_TOOLTIP_GROUPS.includes(g.id as (typeof PREVIEW_TOOLTIP_GROUPS)[number])
													? { ...o, helpText: undefined }
													: o,
											),
										},
									}}
									allGroups={groupsForUi}
									filterOptions={filteredGroupOptions}
									variantId={sel.variantId || '_'}
									selection={sel.selection}
									onRadio={(gid, id) => {
										sel.setRadio(gid, id);
										if (gid === 'families') {
											const slug = String(familyOptionFor(id)?.slug || id).toLowerCase();
											if (slug === 'gravel' || slug.includes('gravel')) setFamily('gravel');
											else if (slug === 'aero' || slug.includes('aero')) setFamily('aero');
										}
										if (gid === 'buildTypes' || gid === 'build-types') {
											sel.setVariant(id);
										}
										if (gid === 'essentials') {
											const opt = essentialsOptions().find((o: any) => o.id === id || o.slug === id);
											const variant = String(opt?.variantSlug || id);
											sel.setVariant(variant);
											sel.setRadio('buildTypes', variant);
										}
									}}
									onMulti={sel.setMulti}
									money={money}
									isMulti={isMulti}
									isOptional={isOptional}
									isRequired={isRequired}
									onClearRadio={sel.clearRadio}
									parentOf={parentOf}
									helpFor={(grp) => {
										const helpText = grp.helpText || '';
										if (!helpText && !grp.guide) return undefined;
										return {
											helpText,
											linkLabel: grp.guide ? grp.linkText || t('guideLink') : undefined,
											onClick: grp.guide ? () => setGuideFor(grp.id) : undefined,
										};
									}}
								/>
							</div>
						))}

					{/* Step 4: Summary Step */}
					{section === 'summary' && (
						<SummaryStep
							title={t('overview')}
							image={essentialModelImage}
							imageAlt={String(activeVariant?.label || activeVariant?.name || '')}
							purchaseDescription={(activeVariant as any)?.fieldData?.['purchase-description'] || activeVariant?.purchaseDescription}
							lines={sel.summaryLines}
							total={sel.total}
							money={money}
							qty={qty}
							onQtyChange={setQty}
							onLineClick={jumpToGroup}
							cards={[]}
						/>
					)}
				</div>

				<CheckoutNav
					price={sel.total}
					subtext={t('shippingLead')}
					formatPrice={money.euro}
					primaryDisabled={section !== 'summary' && !currentStepComplete}
					primaryBlockedHint={blockedHint}
					onPrimaryBlockedClick={() => currentStepMissing[0] && scrollToGroup(currentStepMissing[0])}
					onPrevious={sectionIndex > 0 ? goPrev : undefined}
					{...(section === 'summary'
						? {
								onAddToCart: goToCheckout,
								leaseHref,
								onLease: () => {
									if (typeof window === 'undefined') return;
									window.location.assign(
										config && sel.variantId
											? leasePathFromState(config, sel.variantId, sel.selection, mode, family, qty)
											: leasePathFromSearch(window.location.search),
									);
								},
							}
						: { onNext: goNext })}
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
			<SaveModal
				open={modal === 'save'}
				onClose={() => setModal(null)}
				submitUrl={submitUrl || configUrl.replace(/\/config\/?(\?.*)?$/, '') + '/save'}
				buildUrl={shareUrl || ''}
				model={modelLabel}
				total={sel.total}
			/>
		</div>
	);
}
