import type { Theme } from './core/theme';

export const BRANDS: Record<string, Theme> = {
	baas: {
		accent: '#0096f7',
		text: '#14181a',
		muted: '#8a8a8a',
		cardBg: '#f5f5f5',
		cardBgSelected: '#ffffff',
		previewBg: '#f1f2ee',
		border: '#e4e4e4',
		radius: '8px',
		shadow: '0px 2px 3px rgba(0, 0, 0, 0.05)',
	},
};

export function themeFor(brand?: string): Theme {
	return (brand && BRANDS[brand]) || BRANDS.baas;
}
