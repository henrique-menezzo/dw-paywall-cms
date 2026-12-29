import { MEMBER_PLANS, type PlanId, type Scope } from './data';
import { changedKeys, currentDraft, hasCard, isMember, panelFor, panelsFor, skipOnPaywall, stepForPanel, useStore, viewerOn, withCard, type Draft, type Panel, type Viewer } from './store';
import { oneScreen, resolveCfg, stepAt, stepsFor, visiblePlans, type Cfg } from './preview/resolve';

// who sees this setting, and on which screen. Empty = whatever is on already works
export function whereItShows(k: string, viewer: Viewer, d: Draft, scope: Scope, variant: string | null = null): { viewer?: Viewer; step?: string } {
  // someone who can subscribe, and someone who can upgrade: whoever is on, when it's one of them
  const buyer: Viewer = isMember(viewer) ? withCard('new', hasCard(viewer)) : viewer;
  const member: Viewer = isMember(viewer) ? viewer : withCard('member', hasCard(viewer));
  // with a card on file the pop-up goes straight to paying, so the paywall button isn't there
  if (/^(paywall|plan\.\w+)\.cta$/.test(k) && hasCard(viewer) && resolveCfg(d, scope, variant).layout === 'modal') return { viewer: withCard(viewer, false), step: 'Paywall' };
  if (k === 'paywall.upgradeTitle') return { viewer: member, step: 'Paywall' };
  if (k === 'paywall.title') return { viewer: buyer, step: 'Paywall' };
  if (k === 'checkout.freeMember') return { viewer: buyer === 'saved' ? 'new' : buyer, step: 'Paywall' };
  if (k === 'checkout.dismiss') return skipOnPaywall(d, scope, variant) ? { viewer: member, step: 'Paywall' } : { viewer: buyer, step: 'Success' };
  // with a card on file neither one shows
  if (k === 'checkout.methods' || k === 'checkout.express') return { viewer: viewer === 'member' ? 'nocard' : viewer === 'saved' ? 'new' : viewer, step: 'Checkout' };
  if (k === 'checkout.success' || k.startsWith('upgrade.offer')) return { viewer: buyer, step: 'Success' };
  if (k === 'upgrade.success') return { viewer: member, step: 'Success' };
  // the credit and the total show with or without a card, the button only with one
  if (k === 'upgrade.credit' || k === 'upgrade.dueToday') return { viewer: member, step: 'Checkout' };
  if (k.startsWith('upgrade.')) return { viewer: 'member', step: 'Checkout' };
  if (k.startsWith('paywall.') || k.startsWith('plan.') || k.startsWith('plans.') || k.startsWith('rollout.')) return { step: 'Paywall' };
  return {};
}

// a member with nothing above their plan would show an empty screen
export function memberOn(cfg: Cfg, cur: PlanId): PlanId {
  if (visiblePlans(cfg, 'member', cur).length) return cur;
  return (['insider', 'reader', 'insider_plus', 'all_access'] as PlanId[]).find((p) => visiblePlans(cfg, 'member', p).length) ?? cur;
}

// the texts for a member who upgrades are only there while the preview has a saved card
export const needsCard = (k: string) => k.startsWith('upgrade.') && k !== 'upgrade.success' && !k.startsWith('upgrade.offer');

// the preview follows the field you're in: a text only members see switches it to one
export function showField(k: string) {
  const st = useStore.getState();
  const { scope, variant, pv } = st;
  if (scope === 'profile' || st.route !== 'editor') return;
  const d = currentDraft();
  const cfg = resolveCfg(d, scope, variant);
  const cur0 = viewerOn(scope, pv.viewer);
  const want = whereItShows(k, cur0, d, scope, variant);
  const viewer = needsCard(k) ? 'member' : viewerOn(scope, want.viewer ?? cur0);
  const steps = stepsFor(scope, cfg, viewer) as string[];
  let step = want.step ? stepAt(steps, want.step) : pv.step;
  if (step < 0) step = Math.max(0, stepAt(steps, stepForPanel(st.panel)));
  const cur = isMember(viewer) ? memberOn(cfg, pv.cur) : pv.cur;
  // with the before and after open, it follows you to another override and closes on anything else
  const diff = pv.diff && pv.diff !== ALL && pv.diff !== k ? (changedKeys(d, scope, variant).includes(k) ? k : null) : pv.diff;
  if (viewer !== pv.viewer || step !== pv.step || cur !== pv.cur || diff !== pv.diff) st.setPv({ viewer, step, cur, diff });
}

// the tab on screen: with everything on one screen, what was on Checkout is on Paywall
export function tabNow(): Panel {
  const { scope, variant, pv, panel } = useStore.getState();
  return panel === 'checkout' && oneScreen(resolveCfg(currentDraft(), scope, variant).layout, viewerOn(scope, pv.viewer)) ? 'paywall' : panel;
}

// a tab and the screen that goes with it
export function openTab(p: Panel) {
  const st = useStore.getState();
  const { scope, variant, pv } = st;
  st.setPanel(p);
  const steps = stepsFor(scope, resolveCfg(currentDraft(), scope, variant), viewerOn(scope, pv.viewer)) as string[];
  st.setPv({ step: Math.max(0, stepAt(steps, stepForPanel(p))) });
}

export const ALL = 'all';

// the screens where these settings show, for this viewer
export function screensOf(keys: Iterable<string>, viewer: Viewer, d: Draft, scope: Scope, v: string | null, steps: string[]): Set<string> {
  const out = new Set<string>();
  for (const k of keys) {
    // how many people get it changes nothing on the screen itself
    if (k.startsWith('rollout.')) continue;
    const w = whereItShows(k, viewer, d, scope, v);
    // members without a title of their own see the same one as new people
    const shared = k === 'paywall.title' && !resolveCfg(d, scope, v).upgradeTitle;
    const i = w.step && (!w.viewer || w.viewer === viewer || shared) ? stepAt(steps, w.step) : -1;
    if (i < 0) continue;
    out.add(steps[i]);
    // with a card on file the plans show again next to the payment
    const again = w.step === 'Paywall' && hasCard(viewer) && !k.endsWith('.cta') && (/^plans?\./.test(k) || k === 'paywall.title' || k === 'paywall.upgradeTitle' || (k === 'paywall.subtitle' && !isMember(viewer)));
    if (again) out.add('Checkout');
  }
  return out;
}

// click an override: the preview splits in two, Default next to this place, on the screen where it shows.
// Click it again to go back to one preview
export function seeChange(k: string) {
  const st = useStore.getState();
  const { scope, variant, pv } = st;
  if (pv.diff === k) return st.setPv({ diff: null });
  st.setPv({ diff: k });
  const d = currentDraft();
  const cfg = resolveCfg(d, scope, variant);
  const fixed = scope === 'manageMembershipOffer' || scope === 'profile';
  if (k === ALL) {
    const viewer = viewerOn(scope, pv.viewer);
    const steps = stepsFor(scope, cfg, viewer) as string[];
    const on = screensOf(changedKeys(d, scope, variant), viewer, d, scope, variant, steps);
    if (on.size && !on.has(steps[pv.step])) st.setPv({ step: steps.findIndex((s) => on.has(s)) });
    return;
  }
  // the tab of that setting comes along, so its field is right below
  const p = panelFor(d, scope, k, variant);
  if (panelsFor(scope).includes(p) && st.panel !== p) st.setPanel(p);
  showField(k);
  // members only see the plans above theirs
  const id = k.match(/^plan\.(\w+)/)?.[1];
  const now = useStore.getState().pv;
  if (!id || (!fixed && !isMember(now.viewer))) return;
  const sees = (p: PlanId) => visiblePlans(cfg, 'member', p).some((x) => x.id === id);
  if (sees(now.cur)) return;
  const other = MEMBER_PLANS.find(sees);
  if (other) st.setPv({ cur: other });
  else if (!fixed) st.setPv({ viewer: withCard('new', hasCard(now.viewer)), step: 0 });
}

// go to a setting: its tab, its plan, then the field itself
export function openField(key: string) {
  const st = useStore.getState();
  const p = panelFor(currentDraft(), st.scope, key, st.variant);
  const planId = key.startsWith('plan.') ? (key.split('.')[1] as PlanId) : null;
  if (panelsFor(st.scope).includes(p) && st.panel !== p) st.setPanel(p);
  if (st.openPlan !== planId) st.setOpenPlan(planId);
  showField(key);
  setTimeout(() => {
    const f = document.querySelector<HTMLElement>(`.panel [data-key="${key}"]`);
    if (!f) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    f.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
    // never the Reset next to the name: an Enter there would throw the value away
    const box = f.querySelector('.ctl') ?? f;
    const field = [...box.querySelectorAll<HTMLElement>('input, textarea, select, button')].find((e) => !e.closest('.mark') && !/^(Reset|Remove)$/.test(e.textContent ?? ''));
    field?.focus({ preventScroll: true });
    f.classList.remove('is-found');
    void f.offsetWidth;
    f.classList.add('is-found');
    setTimeout(() => f.classList.remove('is-found'), 1700);
  }, 80);
}
