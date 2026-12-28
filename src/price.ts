import { plan, type Discount, type Display, type PlanId } from './data';

// GROW-1626: enter the real billed price, the paywall derives the rest. Annual plans are shown per month
// (price ÷ 12) and the display format always rounds UP, never down.
const EPS = 1e-9;
export function roundUp(x: number, mode: Display): number {
  if (mode === 'charm') return Math.ceil(x - 0.99 - EPS) + 0.99;
  return Math.ceil(x - EPS);
}
export function fmt(x: number, mode: Display): string {
  const v = roundUp(x, mode);
  if (mode === 'whole') return '$' + v.toLocaleString('en-US');
  return '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
export const money = (x: number) => '$' + x.toLocaleString('en-US', { minimumFractionDigits: x % 1 ? 2 : 0, maximumFractionDigits: 2 });
export const money2 = (x: number) => '$' + x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export type PriceInput = { id: PlanId; actual: number | null; display: Display; discount: Discount };
export type Price = {
  big: string; // what the card shows big, e.g. $6
  per: string; // /mo or ''
  was?: string; // struck price when there's a discount
  billed: string; // the small line under it
  first: number; // what they pay today (first period)
  full: number; // the normal billed price
  off?: number; // discount %
};

export function price({ id, actual, display, discount }: PriceInput): Price {
  const p = plan(id);
  const full = actual ?? p.price;
  if (discount?.intro) {
    const { price: first, months, then } = discount.intro;
    return { big: money2(first), per: '', billed: `First ${months} months for ${money2(first)}, then ${money2(then)}/yr.`, first, full };
  }
  const off = discount && discount.pct > 0 ? discount.pct : undefined;
  const first = off ? Math.round(full * (1 - off / 100) * 100) / 100 : full;
  if (p.cadence === 'once') {
    return { big: money(first), per: '', was: off ? money(full) : undefined, billed: 'billed one time', first, full, off };
  }
  const monthly = (x: number) => (p.cadence === 'year' ? x / 12 : x);
  return {
    big: fmt(monthly(first), display),
    per: '/mo',
    was: off ? fmt(monthly(full), display) : undefined,
    billed: p.cadence === 'year' ? `billed yearly at ${money(first)}.` : off ? `${money(first)} for the first month.` : 'billed monthly',
    first,
    full,
    off,
  };
}

// How much of the current plan comes back as credit when a member upgrades (prorated; the Figma example uses 67.45% of
// Annual: $149 → $100.50)
export const credit = (id: PlanId) => Math.round(plan(id).price * 0.6745 * 100) / 100;
export const cadenceWord = (id: PlanId) => ({ year: 'year', month: 'month', once: 'one time' })[plan(id).cadence];
