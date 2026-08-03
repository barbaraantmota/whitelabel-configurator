import type { Theme } from './core/theme';

export const BRANDS: Record<string, Theme> = {
	baas: {
		logo: 'https://cdn.prod.website-files.com/6a4ba74114b810f95570f553/6a69bf759b6c7c11149330cc_Baas.svg',
		accent: '#96d4dc',
		text: '#14181a',
		muted: '#8a8a8a',
		cardBg: '#f5f5f5',
		cardBgSelected: '#ffffff',
		previewBg: '#f1f2ee',
		border: '#e4e4e4',
		radius: '8px',
		shadow: '0px 2px 3px rgba(0, 0, 0, 0.05)',
	},

	// example second brand — replace with the real one when it lands
	'element-houses': {
		accent: '#c05621',
		font: "'Inter', sans-serif",
		radius: '2px',
		previewBg: '#efece6',
	},
};

export function themeFor(brand?: string): Theme {
	return (brand && BRANDS[brand]) || BRANDS.baas;
}
