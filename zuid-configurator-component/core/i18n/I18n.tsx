import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

export type Lang = 'nl' | 'en';
export type CopyKey = string;
export type Copy = Record<string, string>;
export type Vars = Record<string, string | number>;
export type Translate = (key: CopyKey, vars?: Vars) => string;
export type CopyOverlay = Partial<Record<Lang, Record<string, string>>>;

const LANGS = new Set<string>(['nl', 'en']);

export function langFromTag(tag: string | undefined): Lang {
	const base = String(tag || 'nl')
		.toLowerCase()
		.split(/[-_]/)[0];
	return LANGS.has(base) ? (base as Lang) : 'nl';
}

function ifSupported(tag: string | undefined): string | undefined {
	if (!tag?.trim()) return undefined;
	const base = tag.trim().split(/[-_]/)[0].toLowerCase();
	return LANGS.has(base) ? tag.trim() : undefined;
}

function langFromDocument(doc: Document | undefined): string | undefined {
	if (!doc?.documentElement) return undefined;
	return ifSupported(doc.documentElement.getAttribute('lang') || doc.documentElement.lang);
}

/**
 * Dutch is the default. Language comes from the *page* `<html lang>`,
 * including a parent frame (Webflow code components can sit in a document
 * whose own html lang is still `en`). The Webflow Locale prop is ignored —
 * leftover `en` in the Designer was overriding Dutch pages.
 *
 * `/en/…` in the path is only used when html lang is missing.
 */
export function resolveLocale(_prop?: string): string {
	if (typeof window === 'undefined') return 'nl-NL';

	try {
		if (window.parent && window.parent !== window) {
			const parentLang = langFromDocument(window.parent.document);
			if (parentLang) return parentLang;
		}
	} catch {
		/* cross-origin parent */
	}

	const pageLang = langFromDocument(document);
	if (pageLang) return pageLang;

	const path = window.location.pathname.match(/^\/([a-z]{2})(?:-([a-zA-Z]{2}))?(?:\/|$)/i);
	if (path) {
		const fromPath = path[2] ? `${path[1].toLowerCase()}-${path[2].toUpperCase()}` : path[1].toLowerCase();
		const supported = ifSupported(fromPath);
		if (supported && langFromTag(supported) !== 'nl') return supported;
	}

	return 'nl-NL';
}

/** Resolve after mount so parent-frame `lang` is readable. Starts Dutch. */
export function useResolvedLocale(): string {
	const [locale, setLocale] = useState('nl-NL');
	useEffect(() => {
		setLocale(resolveLocale());
	}, []);
	return locale;
}

function interpolate(template: string, vars?: Vars): string {
	if (!vars) return template;
	return template.replace(/\{(\w+)\}/g, (_, name: string) => (vars[name] != null ? String(vars[name]) : `{${name}}`));
}

/** UI copy comes only from the Webflow Copy collection via `/config`. */
export function translate(locale: string | undefined, key: CopyKey, vars?: Vars, overlay?: CopyOverlay): string {
	const lang = langFromTag(locale);
	const raw = overlayValue(overlay, lang, key) || '';
	return interpolate(raw, vars);
}

function overlayValue(overlay: CopyOverlay | undefined, lang: Lang, key: string): string | undefined {
	const merged = { ...(overlay?.nl || {}), ...(overlay?.[lang] || {}) };
	const kebab = key.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
	const v = merged[key] || merged[kebab] || merged[key.toLowerCase()] || merged[kebab.replace(/-/g, '')];
	const text = v != null ? String(v).trim() : '';
	return text || undefined;
}

const I18nContext = createContext<{ locale: string; t: Translate }>({
	locale: 'nl-NL',
	t: (key, vars) => translate('nl-NL', key, vars),
});

export function I18nProvider({
	locale,
	copy,
	children,
}: {
	locale: string;
	copy?: CopyOverlay;
	children: React.ReactNode;
}) {
	const value = useMemo(
		() => ({
			locale,
			t: ((key: CopyKey, vars?: Vars) => translate(locale, key, vars, copy)) as Translate,
		}),
		[locale, copy],
	);
	return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useT(): Translate {
	return useContext(I18nContext).t;
}

export function useLocale(): string {
	return useContext(I18nContext).locale;
}
