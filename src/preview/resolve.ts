import { INITIATORS, plan, type Badge, type Discount, type Display, type Layout, type Method, type PlanId, type Scope } from '../data';
import { price, type Price } from '../price';
import { get, getPlans, getStr, type Draft } from '../store';

export type PlanView = {
  id: PlanId;
  title: string;
  desc: string;
  cta: string;
  badge: Badge;
  discount: Discount;
  discountBadge: boolean;
  display: Display;
  actual: number | null;
  p: Price;
};
export type Cfg = {
  native: boolean;
  traffic: number;
  layout: Layout;
  title: string;
  upgradeTitle: string;
  subtitle: string;
  cta: string;
  plans: PlanView[];
  preselect: PlanId | '';
  dismiss: string;
  freeMember: string;
  express: string;
  success: string;
  methods: Method[];
  up: { offerHeading: string; offerLabel: string; offerCta: string; cta: string; upgrading: string; success: string; credit: string; dueToday: string };
};

export function planView(d: Draft, scope: Scope, id: PlanId, v: string | null): PlanView {
  const g = (f: string) => get(d, scope, `plan.${id}.${f}`, v);
  const discount = g('discount') as Discount;
  const display = (g('display') as Display) ?? 'whole';
  const actual = (g('actual') as number | null) ?? null;
  return {
    id,
    title: (g('title') as string) || plan(id).name,
    desc: (g('desc') as string) ?? '',
    cta: (g('cta') as string) ?? '',
    badge: (g('badge') as Badge) ?? { style: 'none', text: '' },
    discount,
    discountBadge: !!g('discountBadge'),
    display,
    actual,
    p: price({ id, actual, display, discount }),
  };
}

export function resolveCfg(d: Draft, scope: Scope, v: string | null = null): Cfg {
  const s = (k: string) => getStr(d, scope, k, v);
  return {
    native: !!get(d, scope, 'rollout.native', v),
    traffic: Number(get(d, scope, 'rollout.traffic', v) ?? 100),
    layout: ((get(d, scope, 'paywall.layout', v) as Layout) || 'drawer'),
    title: s('paywall.title'),
    upgradeTitle: s('paywall.upgradeTitle'),
    subtitle: s('paywall.subtitle'),
    cta: s('paywall.cta'),
    plans: getPlans(d, scope, v).map((id) => planView(d, scope, id, v)),
    preselect: s('plans.preselect') as PlanId | '',
    dismiss: s('checkout.dismiss'),
    freeMember: s('checkout.freeMember'),
    express: s('checkout.express'),
    success: s('checkout.success'),
    methods: (get(d, scope, 'checkout.methods', v) as Method[]) ?? [],
    up: {
      offerHeading: s('upgrade.offerHeading'),
      offerLabel: s('upgrade.offerLabel'),
      offerCta: s('upgrade.offerCta'),
      cta: s('upgrade.cta'),
      upgrading: s('upgrade.upgrading'),
      success: s('upgrade.success'),
      credit: s('upgrade.credit'),
      dueToday: s('upgrade.dueToday'),
    },
  };
}

// what a member on `cur` sees: only plans above theirs, and only the ones this entry point includes
export const visiblePlans = (cfg: Cfg, viewer: 'new' | 'member', cur: PlanId) => (viewer === 'new' ? cfg.plans : cfg.plans.filter((p) => plan(p.id).rank > plan(cur).rank));

export type StepName = 'Offer card' | 'Profile' | 'Paywall' | 'Checkout' | 'Success' | 'Upgrade' | 'Confirm' | 'Done' | 'Default experience';
export function stepsFor(scope: Scope, cfg: Cfg, viewer: 'new' | 'member'): StepName[] {
  if (scope === 'profile') return ['Profile'];
  // the article sheet shows either way; without native checkout its button opens the subscribe page
  if (!cfg.native && scope === 'article') return ['Paywall', 'Default experience'];
  if (!cfg.native) return scope === 'manageMembershipOffer' ? ['Offer card', 'Default experience'] : ['Default experience'];
  if (scope === 'manageMembershipOffer') return ['Offer card', 'Paywall', 'Confirm', 'Done'];
  return viewer === 'new' ? ['Paywall', 'Checkout', 'Success', 'Upgrade'] : ['Paywall', 'Confirm', 'Done'];
}

export const behindFor = (scope: Scope) => (scope === 'default' ? 'video' : scope === 'profile' ? 'account' : INITIATORS.find((i) => i.id === scope)!.behind);

export const fill = (s: string, t: { discount?: string; plan?: string; currentPlan?: string }) =>
  s
    .replace(/\{discount\}/g, t.discount ?? '{discount}')
    .replace(/\{plan\}/g, t.plan ?? '{plan}')
    .replace(/\{currentPlan\}/g, t.currentPlan ?? '{currentPlan}');
