import type { PlanId } from './data';
import { currentDraft, panelFor, panelsFor, skipOnPaywall, stepForPanel, useStore, type Panel, type Viewer } from './store';
import { resolveCfg, stepsFor, visiblePlans } from './preview/resolve';

// who sees this setting, and on which screen. Empty = whatever is on already works
function whereItShows(k: string, viewer: Viewer): { viewer?: Viewer; step?: string } {
  const st = useStore.getState();
  const d = currentDraft();
  const { scope, variant } = st;
  const buyer: Viewer = viewer === 'saved' ? 'saved' : 'new';
  if (k === 'paywall.upgradeTitle') return { viewer: 'member', step: 'Paywall' };
  if (k === 'paywall.title') {
    const own = resolveCfg(d, scope, variant).upgradeTitle;
    return { viewer: viewer === 'member' && own ? 'new' : undefined, step: 'Paywall' };
  }
  if (k === 'checkout.freeMember') return { viewer: 'new', step: 'Paywall' };
  if (k === 'checkout.dismiss') return skipOnPaywall(d, scope, variant) ? { viewer: 'member', step: 'Paywall' } : { viewer: buyer, step: 'Success' };
  if (k === 'checkout.methods' || k === 'checkout.express') return { viewer: 'new', step: 'Checkout' };
  if (k === 'checkout.success' || k.startsWith('upgrade.offer')) return { viewer: buyer, step: 'Success' };
  if (k === 'upgrade.success') return { viewer: 'member', step: 'Done' };
  if (k.startsWith('upgrade.')) return { viewer: 'member', step: 'Confirm' };
  if (k.startsWith('paywall.') || k.startsWith('plan.') || k.startsWith('plans.') || k.startsWith('rollout.')) return { step: 'Paywall' };
  return {};
}

// the preview follows the field you're in: a text only members see switches it to Member
export function showField(k: string) {
  const st = useStore.getState();
  const { scope, variant, pv } = st;
  if (scope === 'profile' || st.route !== 'editor') return;
  const d = currentDraft();
  const cfg = resolveCfg(d, scope, variant);
  const fixed = scope === 'manageMembershipOffer';
  const cur0: Viewer = fixed ? 'member' : pv.viewer;
  const want = whereItShows(k, cur0);
  const viewer = fixed ? 'member' : (want.viewer ?? cur0);
  const steps = stepsFor(scope, cfg, viewer) as string[];
  let step = want.step ? steps.indexOf(want.step) : pv.step;
  if (step < 0) step = Math.max(0, want.step === 'Paywall' ? 0 : steps.indexOf(stepForPanel(st.panel, viewer)));
  // a member with nothing above their plan would show an empty screen
  const seen = viewer === 'member' && !visiblePlans(cfg, 'member', pv.cur).length;
  const cur = seen ? ((['insider', 'reader', 'insider_plus', 'all_access'] as PlanId[]).find((p) => visiblePlans(cfg, 'member', p).length) ?? pv.cur) : pv.cur;
  if (viewer !== pv.viewer || step !== pv.step || cur !== pv.cur) st.setPv({ viewer, step, cur });
}

// go to a setting: its tab, its plan, then the field itself
export function openField(key: string) {
  const st = useStore.getState();
  const p = panelFor(currentDraft(), st.scope, key, st.variant);
  const planId = key.startsWith('plan.') ? (key.split('.')[1] as PlanId) : null;
  if (p && panelsFor(st.scope).includes(p as Panel) && st.panel !== p) st.setPanel(p);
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
