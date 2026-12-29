import { CHECKOUT, INITIATORS, hasOffer, offerFor, plan, type Badge, type Discount, type Display, type Layout, type Method, type PlanId, type Scope } from '../data';
import { price, type Price } from '../price';
import { get, getPlans, getStr, hasCard, isMember, type Draft, type Viewer } from '../store';

export type PlanView = {
  id: PlanId;
  title: string;
  desc: string;
  cta: string;
  badge: Badge;
  discount?: Discount; // what's off for whoever is looking: the one set here, or the upgrade offer for a member
  discountBadge: boolean;
  display: Display;
  p: Price;
};
export type Cfg = {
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
  // the offer that can come after someone subscribes
  upsell: boolean;
  up: { offerHeading: string; offerLabel: string; offerCta: string; cta: string; upgrading: string; success: string; credit: string; dueToday: string };
};

export function planView(d: Draft, scope: Scope, id: PlanId, v: string | null): PlanView {
  const g = (f: string) => get(d, scope, `plan.${id}.${f}`, v);
  const display = (g('display') as Display) ?? 'whole';
  const set = g('discount') as Discount | null;
  const discount = hasOffer(set) ? set : undefined;
  return {
    id,
    title: (g('title') as string) || plan(id).name,
    desc: (g('desc') as string) ?? '',
    cta: (g('cta') as string) ?? '',
    badge: (g('badge') as Badge) ?? { style: 'none', text: '' },
    discount,
    discountBadge: !!g('discountBadge'),
    display,
    p: price({ id, display, discount }),
  };
}

// The same plan for a member on `cur`: the upgrade offer Lifecycle Management has for them, or the full price.
// The discount set here is only for people without a subscription
export function forMember(v: PlanView, cur: PlanId): PlanView {
  const discount = offerFor(v.id, cur);
  return { ...v, discount, p: price({ id: v.id, display: v.display, discount }) };
}

export function resolveCfg(d: Draft, scope: Scope, v: string | null = null): Cfg {
  const s = (k: string) => getStr(d, scope, k, v);
  return {
    traffic: Number(get(d, scope, 'rollout.traffic', v) ?? 100),
    layout: (get(d, scope, 'paywall.layout', v) as Layout) || 'modal',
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
    upsell: get(d, scope, 'upgrade.offer', v) !== false,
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

// the plan that's already picked when it opens
export const opensOn = (cfg: Cfg, shown: PlanView[]): PlanId | undefined => shown.find((p) => p.id === cfg.preselect)?.id ?? shown[0]?.id;

// what a member on `cur` sees: only plans above theirs, and only the ones this initiator includes, at what they pay to move up
export const visiblePlans = (cfg: Cfg, viewer: Viewer, cur: PlanId) => (!isMember(viewer) ? cfg.plans : cfg.plans.filter((p) => plan(p.id).rank > plan(cur).rank).map((p) => forMember(p, cur)));

export type StepName = 'Offer card' | 'Profile' | 'Sign up' | 'Paywall' | 'Checkout' | 'Add card' | 'Success';
// Paying always happens in the pop-up. The drawer only changes the first screen.
// With a card on file, plans and payment are one screen in the pop-up, and another card is added on the screen after it.
// Without an account the site has people sign up: before the plans in the pop-up, after picking one in a drawer.
// Until V3 there's only the paywall, with the sign up when it comes before it. A card on file still puts the payment
// on it, since in the pop-up they're one screen.
export function stepsFor(scope: Scope, cfg: Cfg, viewer: Viewer): StepName[] {
  if (scope === 'profile') return ['Profile'];
  const modal = cfg.layout === 'modal';
  if (!CHECKOUT) return viewer === 'anon' && modal ? ['Sign up', 'Paywall'] : [oneScreen(cfg.layout, viewer) ? 'Checkout' : 'Paywall'];
  if (viewer === 'anon') return modal ? ['Sign up', 'Paywall', 'Checkout', 'Success'] : ['Paywall', 'Sign up', 'Checkout', 'Success'];
  const first: StepName[] = scope === 'manageMembershipOffer' ? ['Offer card'] : [];
  if (!hasCard(viewer)) return [...first, 'Paywall', 'Checkout', 'Success'];
  return [...first, ...(modal ? [] : (['Paywall'] as StepName[])), 'Checkout', 'Add card', 'Success'];
}
// with a saved card the pop-up has the plans and the payment on one screen, so there's no checkout of its own
export const oneScreen = (layout: Layout, viewer: Viewer) => layout === 'modal' && hasCard(viewer);
// where a screen is in the flow. With no paywall of its own, it's the screen that has the plans
export function stepAt(steps: string[], name: string): number {
  const i = steps.indexOf(name);
  return i >= 0 || name !== 'Paywall' ? i : steps.indexOf('Checkout');
}

export const behindFor = (scope: Scope) => (scope === 'default' ? 'video' : scope === 'profile' ? 'account' : INITIATORS.find((i) => i.id === scope)!.behind);

export const fill = (s: string, t: { discount?: string; plan?: string; currentPlan?: string }) =>
  s
    .replace(/\{discount\}/g, t.discount ?? '{discount}')
    .replace(/\{plan\}/g, t.plan ?? '{plan}')
    .replace(/\{currentPlan\}/g, t.currentPlan ?? '{currentPlan}');
