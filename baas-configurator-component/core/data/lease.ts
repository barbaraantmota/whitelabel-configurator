/** Private lease CAP table (48 months). Amounts are eurocents. CAP = 3999 + index * 50. */
const MONTHLY_CENTS = [
	12895, 13095, 13195, 13295, 13495, 13595, 13695, 13895, 13995, 14095, 14295, 14395, 14595, 14695, 14795, 14995, 15095, 15195, 15395,
	15495, 15595, 15795, 15895, 15995, 16195, 16295, 16395, 16595, 16695, 16895, 16995, 17095, 17295, 17395, 17495, 17695, 17795, 17895,
	18095, 18195, 18295, 18495, 18595, 18695, 18895, 18995, 19095, 19295, 19395, 19595, 19695, 19795, 19995, 20095, 20195, 20395, 20495,
	20595, 20795, 20895, 20995, 21195, 21295, 21395, 21595, 21695, 21895, 21995, 22095, 22295, 22395, 22495, 22695, 22795, 22895, 23095,
	23195, 23295, 23495, 23595, 23695, 23895, 23995, 24095, 24295, 24395, 24595, 24695, 24795, 24995, 25095, 25195, 25395, 25495, 25595,
	25795, 25895, 25995, 26195, 26295, 26395, 26595, 26695, 26795, 26995, 27095, 27295, 27395, 27495, 27695, 27795, 27895, 28095, 28195,
	28295, 28495, 28595, 28695, 28895, 28995, 29095, 29295, 29395, 29595, 29695, 29795, 29995, 30095, 30195, 30395, 30495, 30595, 30795,
	30895, 30995, 31195, 31295, 31395, 31595, 31695, 31795, 31995, 32095, 32295, 32395, 32495, 32695, 32795, 32895, 33095, 33195, 33295,
	33495, 33595, 33695, 33895, 33995, 34095, 34295, 34395, 34595, 34695, 34795, 34995, 35095, 35195, 35395, 35495, 35595, 35795, 35895,
	35995, 36195, 36295, 36395, 36595, 36695, 36795, 36995, 37095, 37295, 37395, 37495, 37695, 37795, 37895, 38095, 38195, 38295, 38495,
	38595, 38695, 38895, 38995, 39095, 39295, 39395, 39595, 39695, 39795, 39995, 40095, 40195, 40395, 40495, 40595, 40795, 40895, 40995,
	41195, 41295, 41395, 41595, 41695, 41795, 41995, 42095, 42295, 42395, 42495, 42695,
] as const;

export const LEASE_CAP_MIN = 3999;
export const LEASE_CAP_MAX = 14999;
export const LEASE_CAP_STEP = 50;

export function monthlyLease(price: number): number {
	const p = Number(price) || 0;
	if (p <= 0) return 0;
	const maxIndex = MONTHLY_CENTS.length - 1;
	const index = p <= LEASE_CAP_MIN ? 0 : Math.min(maxIndex, Math.ceil((p - LEASE_CAP_MIN) / LEASE_CAP_STEP));
	return MONTHLY_CENTS[index] / 100;
}

const SKU_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

function randomSkuSuffix(length = 6): string {
	const bytes = new Uint8Array(length);
	crypto.getRandomValues(bytes);
	let out = '';
	for (let i = 0; i < length; i++) out += SKU_ALPHABET[bytes[i]! % SKU_ALPHABET.length];
	return out;
}

function slugPart(value: string): string {
	return String(value || '')
		.toLowerCase()
		.normalize('NFKD')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

/** `shimano-dura-ace-r9270-di2` → `duraace` */
function groupsetToken(slugOrLabel: string): string {
	let s = slugPart(slugOrLabel);
	s = s.replace(/^(shimano|sram)-/, '');
	s = s.replace(/-r\d+.*$/, '');
	s = s.replace(/-axs.*$/, '');
	s = s.replace(/-e\d+.*$/, '');
	s = s.replace(/-with-.*$/, '');
	s = s.replace(/-met-.*$/, '');
	return s.replace(/-/g, '');
}

export function leaseOmschrijving(opts: { brand: string; model: string; groupset?: string }): string {
	const brand = slugPart(opts.brand).replace(/-/g, '') || 'baas';
	const model = slugPart(opts.model) || 'novel-aero';
	const groupset = groupsetToken(opts.groupset || '');
	return [brand, model, groupset].filter(Boolean).join('-');
}

/** `/lease?code=BAAS-NOVEL-AERO-K7M3P2&omschrijving=baas-novel-aero-duraace&inkoopprijs=4999` */
export function buildLeaseHref(opts: { brand: string; variantId: string; groupset?: string; price: number; path?: string }): string {
	const model = slugPart(opts.variantId) || 'novel-aero';
	const omschrijving = leaseOmschrijving({ brand: opts.brand, model, groupset: opts.groupset });
	const params = new URLSearchParams({
		code: `BAAS-${model.toUpperCase()}-${randomSkuSuffix()}`,
		omschrijving,
		inkoopprijs: String(Number(opts.price) || 0),
	});
	return `${opts.path || '/lease'}?${params.toString()}`;
}
