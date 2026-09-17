import type { SummaryLine } from './components/SummaryTable';

export const DEFAULT_SHOPIFY_SHOP = 'baas-cycling-4hxnyg8k.myshopify.com';
export const DEFAULT_SHOPIFY_VARIANT_ID = '54062802174299';
const LEGACY_DEV_VARIANT_ID = '50341369774437';

function slugify(value: string): string {
	return String(value || '')
		.toLowerCase()
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[''`]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

/** Shopify variant ids on baas-cycling-4hxnyg8k, keyed by configurator slug or product title. */
export const SHOPIFY_VARIANT_BY_MODEL: Record<string, string> = {
	'novel-aero': '54062802174299',
	'novel-aero-signature-serie': '54062802174299',
	'novel-aero-frameset': '54062802207067',
	'novel-gravel': '54062803026267',
	'novel-gravel-signature-serie': '54062803026267',
	'novel-gravel-complete': '54062802370907',
	'novel-gravel-frameset': '54062802993499',
	'novel-aero-baas-friday': '54062802960731',
	'baas-essential-serie-novel-aero-105-di2-matte-visible-carbon-hologram-logos': '54062803779931',
	'baas-essential-serie-novel-aero-105-di2-bright-red-to-glossy-naked-carbon': '54062803681627',
	'baas-essential-serie-novel-aero-105-di2-white-dabbed-silver-gold': '54062803714395',
	'baas-novel-aero-s-crystalized-silver-white-ultegra-di2': '54062803157339',
	'baas-novel-aero-m-moondust-silver-ultegra-di2': '54062803124571',
	'baas-novel-aero-ml-purple-interference-ultegra-di2': '54062803091803',
};

const VISIBLE_PROPERTY_LIMIT = 19;

export type CartComponent = { label: string; value: string; price: number };

type StorefrontWindow = Window & {
	SC_BACKEND?: string;
	SC_STORE_KEY?: string;
	SC_CART_KEY?: string;
	addToConfigCart?: (...args: never[]) => unknown;
	updateCartCount?: (count: number) => void;
	updateCheckoutLinks?: (url: string) => void;
};

export function normalizeShopHost(shop: string): string {
	return String(shop || '')
		.trim()
		.replace(/^https?:\/\//i, '')
		.replace(/\/+$/, '');
}

export function shopifyVariantForModel(...keys: (string | undefined)[]): string {
	for (const raw of keys) {
		const key = slugify(String(raw || ''));
		if (key && SHOPIFY_VARIANT_BY_MODEL[key]) return SHOPIFY_VARIANT_BY_MODEL[key];
		const digits = String(raw || '')
			.trim()
			.replace(/\s+/g, '');
		if (/^\d{10,}$/.test(digits) && digits !== LEGACY_DEV_VARIANT_ID) return digits;
	}
	return DEFAULT_SHOPIFY_VARIANT_ID;
}

/** Line-item properties from Overzicht. Duplicate labels are joined. No prices. */
export function cartPropertiesFromSummary(lines: SummaryLine[], hidden: Record<string, string> = {}): Record<string, string> {
	const merged = new Map<string, string[]>();
	for (const line of lines) {
		const key = String(line.label || '').trim();
		const value = String(line.displayValue || line.value || '').trim();
		if (!key || !value) continue;
		const values = merged.get(key) || [];
		if (!values.includes(value)) values.push(value);
		merged.set(key, values);
	}

	const props: Record<string, string> = {};
	let n = 0;
	for (const [key, values] of merged) {
		if (n >= VISIBLE_PROPERTY_LIMIT) break;
		props[key] = values.join(', ');
		n += 1;
	}

	for (const [key, value] of Object.entries(hidden)) {
		const v = String(value || '').trim();
		if (!key || !v) continue;
		props[key] = v;
	}
	return props;
}

export function cartComponentsFromSummary(lines: SummaryLine[]): CartComponent[] {
	const out: CartComponent[] = [];
	for (const line of lines) {
		const label = String(line.label || '').trim();
		const value = String(line.displayValue || line.value || '').trim();
		if (!label || !value) continue;
		out.push({ label, value, price: Number(line.price) || 0 });
	}
	return out;
}

/** Readable `/cart/add` URL. Shopify accepts percent-encoded `properties[key]`. */
export function cartAddUrl(shop: string, variantId: string, qty: number, props: Record<string, string>, returnTo = '/checkout'): string {
	const host = normalizeShopHost(shop);
	const id = String(variantId || '')
		.trim()
		.replace(/\s+/g, '');
	if (!host || !id) return '';
	const p = new URLSearchParams({
		id,
		quantity: String(Math.max(1, Number(qty) || 1)),
	});
	for (const [key, value] of Object.entries(props)) {
		if (!key || value == null || value === '') continue;
		p.append(`properties[${key}]`, value);
	}
	if (returnTo) p.append('return_to', returnTo);
	return `https://${host}/cart/add?${p}`;
}

export function checkoutUrl(opts: {
	shop?: string;
	variantId?: string;
	modelId?: string;
	qty?: number;
	lines: SummaryLine[];
	configUrl?: string;
	returnTo?: string;
}): string {
	const shop = opts.shop || DEFAULT_SHOPIFY_SHOP;
	const variantId = shopifyVariantForModel(opts.modelId, opts.variantId);
	const hidden: Record<string, string> = {};
	if (opts.configUrl) hidden._config = opts.configUrl;
	return cartAddUrl(shop, variantId, opts.qty ?? 1, cartPropertiesFromSummary(opts.lines, hidden), opts.returnTo ?? '/checkout');
}

export type AddToConfigCartResult = {
	ok: boolean;
	checkoutUrl: string | null;
	error?: 'missing_backend' | 'missing_store_key' | 'http' | 'network';
	status?: number;
	message?: string;
};

/** Fixed prepayment until they switch to a percentage. */
export const PREPAYMENT_TYPE = 'amount' as const;
export const PREPAYMENT_AMOUNT = 500;
export async function addToConfigCart(
	variantId: string | number,
	variantComponents: CartComponent[],
	amountType: 'amount' | 'percentage' = PREPAYMENT_TYPE,
	amount = PREPAYMENT_AMOUNT,
	quantity = 1,
): Promise<AddToConfigCartResult> {
	if (typeof window === 'undefined') return { ok: false, checkoutUrl: null, error: 'missing_backend' };
	const w = window as StorefrontWindow;
	const backend = String(w.SC_BACKEND || '').replace(/\/+$/, '');
	if (!backend) return { ok: false, checkoutUrl: null, error: 'missing_backend' };
	if (!w.SC_STORE_KEY) return { ok: false, checkoutUrl: null, error: 'missing_store_key' };

	const type = amountType === 'percentage' ? 'percentage' : 'amount';
	const value = Number(amount);
	const prepayment = Number.isFinite(value) ? value : PREPAYMENT_AMOUNT;

	try {
		const res = await fetch(`${backend}/api/cart/add-configuration`, {
			method: 'POST',
			credentials: 'include',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				store_key: w.SC_STORE_KEY,
				cart_id: w.SC_CART_KEY ? localStorage.getItem(w.SC_CART_KEY) : null,
				placeholder_variant_id: String(variantId || '').replace(/\s+/g, ''),
				components: variantComponents,
				quantity: Math.max(1, Number(quantity) || 1),
				amount_type: type,
				amount: prepayment,
			}),
		});
		const data = (await res.json().catch(() => null)) as {
			cart_id?: string;
			item_count?: number;
			checkout_url?: string;
			checkoutUrl?: string;
			url?: string;
			error?: string;
			message?: string;
		} | null;
		if (!res.ok) {
			const message = String(data?.message || data?.error || '').trim();
			console.error('addToConfigCart failed', res.status, data);
			return { ok: false, checkoutUrl: null, error: 'http', status: res.status, message: message || undefined };
		}
		if (data?.cart_id && w.SC_CART_KEY) localStorage.setItem(w.SC_CART_KEY, data.cart_id);
		if (typeof data?.item_count === 'number') w.updateCartCount?.(data.item_count);
		const checkoutUrl = String(data?.checkout_url || data?.checkoutUrl || data?.url || '').trim() || null;
		if (checkoutUrl) w.updateCheckoutLinks?.(checkoutUrl);
		return { ok: true, checkoutUrl };
	} catch (err) {
		console.error('addToConfigCart network error', err);
		return { ok: false, checkoutUrl: null, error: 'network' };
	}
}

/** @deprecated Use addToConfigCart(variantId, components, 'amount', 500, qty). */
export async function addConfigurationToCart(opts: { variantId: string; qty?: number; lines: SummaryLine[] }): Promise<string | null> {
	const result = await addToConfigCart(opts.variantId, cartComponentsFromSummary(opts.lines), PREPAYMENT_TYPE, PREPAYMENT_AMOUNT, opts.qty);
	return result.checkoutUrl;
}

if (typeof window !== 'undefined') {
	const w = window as StorefrontWindow;
	if (typeof w.addToConfigCart !== 'function') {
		w.addToConfigCart = (
			variantId: string | number,
			variantComponents: CartComponent[],
			amountType?: 'amount' | 'percentage',
			amount?: number,
		) => addToConfigCart(variantId, variantComponents, amountType, amount).then((r) => r.checkoutUrl);
	}
}
