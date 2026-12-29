import { MEMBER_PLANS, hasOffer, offerFor, plan, type Discount, type PlanId, type Scope } from './data';
import { changedKeys, currentDraft, defaultPanel, get, hasCard, isMember, panelFor, panelsFor, skipOnPaywall, stepForPanel, useStore, viewerOn, withCard, type Draft, type Panel, type Person, type Viewer } from './store';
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
  // a discount is for people without a subscription. Its badge also shows on the upgrade offer, to members who can get it
  if (k.endsWith('.discount')) return { viewer: buyer, step: 'Paywall' };
  if (k.endsWith('.discountBadge')) {
    const set = hasOffer(get(d, scope, k.replace('Badge', ''), variant) as Discount | null);
    const up = !!offerFor(k.split('.')[1] as PlanId);
    return { viewer: isMember(viewer) ? (up || !set ? member : buyer) : set || !up ? buyer : member, step: 'Paywall' };
  }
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

const planOf = (k: string) => (k.match(/^plan\.(\w+)/)?.[1] as PlanId) ?? null;
const kind = (v: Viewer) => withCard(v, false);
const samePerson = (a: Person, b: Person) => kind(a.viewer) === kind(b.viewer) && (!isMember(a.viewer) || a.cur === b.cur);

// who has to be in the preview for this setting to show: this person, whenever it's on their screen
export function whoSees(k: string, p: Person, d: Draft, scope: Scope, variant: string | null): Person & { step?: string } {
  const from = viewerOn(scope, p.viewer);
  const { viewer: want, step } = whereItShows(k, from, d, scope, variant);
  const viewer = needsCard(k) ? 'member' : viewerOn(scope, want ?? from);
  if (!isMember(viewer) || scope === 'profile') return { viewer, cur: p.cur, step };
  const cfg = resolveCfg(d, scope, variant);
  const cur = memberOn(cfg, p.cur);
  // members only see the plans above theirs
  const id = planOf(k);
  if (!id || plan(id).rank > plan(cur).rank) return { viewer, cur, step };
  const other = MEMBER_PLANS.find((x) => visiblePlans(cfg, 'member', x).some((y) => y.id === id));
  if (other) return { viewer, cur: other, step };
  return { viewer: viewerOn(scope, withCard('new', hasCard(viewer))), cur, step: 'Paywall' };
}

const stepOn = (want: string | undefined, viewer: Viewer) => {
  const { scope, variant, pv, panel } = useStore.getState();
  const steps = stepsFor(scope, resolveCfg(currentDraft(), scope, variant), viewer) as string[];
  const step = want ? stepAt(steps, want) : pv.step;
  return step < 0 ? Math.max(0, stepAt(steps, stepForPanel(panel))) : step;
};
// with the before and after open, it follows you to another override and closes on anything else
const diffOn = (k: string) => {
  const { scope, variant, pv } = useStore.getState();
  return pv.diff && pv.diff !== ALL && pv.diff !== k ? (changedKeys(currentDraft(), scope, variant).includes(k) ? k : null) : pv.diff;
};

// The preview goes to the screen of the field you're in. It never changes who's in it: that's up to you
export function showField(k: string) {
  const { scope, variant, pv, route, setPv } = useStore.getState();
  if (scope === 'profile' || route !== 'editor') return;
  const now = viewerOn(scope, pv.viewer);
  const want = whereItShows(k, now, currentDraft(), scope, variant);
  const viewer = needsCard(k) ? 'member' : viewerOn(scope, want.viewer ?? now);
  const diff = diffOn(k);
  if (kind(viewer) !== kind(now)) return diff !== pv.diff ? setPv({ diff }) : undefined;
  const step = stepOn(want.step, viewer);
  if (viewer !== now || step !== pv.step || diff !== pv.diff) setPv({ viewer: viewer !== now ? viewer : pv.viewer, step, diff, back: pv.back });
}

// You asked to see this one. If the person you picked doesn't get it, the preview borrows someone who does,
// says so, and has the way back
export function showSetting(k: string) {
  const { scope, variant, pv, route, setPv } = useStore.getState();
  if (scope === 'profile' || route !== 'editor') return;
  const you: Person = pv.back ?? { viewer: pv.viewer, cur: pv.cur };
  const here: Person = { ...you, viewer: viewerOn(scope, you.viewer) };
  const { step, ...who } = whoSees(k, you, currentDraft(), scope, variant);
  const still = samePerson(who, here);
  setPv({
    viewer: who.viewer === here.viewer ? you.viewer : who.viewer,
    cur: still ? you.cur : who.cur,
    back: still ? null : you,
    step: stepOn(step, who.viewer),
    diff: diffOn(k),
  });
}

// You change who's in the preview. What was open for the last person closes, so the editor starts again on the paywall
// they get: the page of a plan, and a before and after they don't see
export function pickPerson(x: Partial<Person>, step?: number) {
  const { scope, variant, pv, setPv, setOpenPlan } = useStore.getState();
  const was: Person = { viewer: viewerOn(scope, pv.viewer), cur: pv.cur };
  const now: Person = { ...was, ...x };
  const seen = !pv.diff || pv.diff === ALL || samePerson(whoSees(pv.diff, now, currentDraft(), scope, variant), now);
  if (!samePerson(was, now) && (isMember(was.viewer) || isMember(now.viewer))) setOpenPlan(null);
  // only the card changed, so on a page for members it's still you outside of it
  const you = scope === 'manageMembershipOffer' && x.viewer && !x.cur && !isMember(pv.viewer) ? { ...x, viewer: withCard(pv.viewer, hasCard(x.viewer)) } : x;
  setPv({ ...you, ...(step === undefined ? {} : { step }), ...(seen ? {} : { diff: null }) });
}

// an offer card opens on a member who gets it
export function showOffer(plans: PlanId[]) {
  const { scope, pv, setPv } = useStore.getState();
  const you: Person = pv.back ?? { viewer: pv.viewer, cur: pv.cur };
  const still = !plans.length || plans.includes(you.cur);
  setPv({ viewer: still ? you.viewer : viewerOn(scope, you.viewer), cur: still ? you.cur : plans.includes('insider') ? 'insider' : plans[0], back: still ? null : you, step: 0 });
}

// closes the before and after, and puts back whoever you had in the preview
export function closeChange() {
  const { pv, setPv } = useStore.getState();
  if (!pv.back) return setPv({ diff: null });
  setPv({ diff: null });
  pickPerson(pv.back);
  openTab(tabNow(), true);
}

// the tab on screen: with everything on one screen, what was on Checkout is on Paywall
export function tabNow(): Panel {
  const { scope, variant, pv, panel } = useStore.getState();
  if (!panelsFor(scope, variant).includes(panel)) return defaultPanel(scope);
  return panel === 'checkout' && oneScreen(resolveCfg(currentDraft(), scope, variant).layout, viewerOn(scope, pv.viewer)) ? 'paywall' : panel;
}

// a tab and the screen that goes with it
export function openTab(p: Panel, stay = false) {
  const st = useStore.getState();
  const { scope, variant, pv } = st;
  if (!stay) st.setPanel(p);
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
  if (pv.diff === k) return closeChange();
  if (k === ALL) {
    closeChange();
    const d = currentDraft();
    const now = useStore.getState().pv;
    const viewer = viewerOn(scope, now.viewer);
    const steps = stepsFor(scope, resolveCfg(d, scope, variant), viewer) as string[];
    const on = screensOf(changedKeys(d, scope, variant), viewer, d, scope, variant, steps);
    st.setPv({ diff: k, ...(on.size && !on.has(steps[now.step]) ? { step: steps.findIndex((s) => on.has(s)) } : {}) });
    return;
  }
  st.setPv({ diff: k });
  // the tab of that setting comes along, so its field is right below
  const p = panelFor(currentDraft(), scope, k, variant);
  if (panelsFor(scope, variant).includes(p) && st.panel !== p) st.setPanel(p);
  showSetting(k);
}

// go to a setting: its tab, its plan, then the field itself
export function openField(key: string) {
  const st = useStore.getState();
  const p = panelFor(currentDraft(), st.scope, key, st.variant);
  const planId = planOf(key);
  if (panelsFor(st.scope, st.variant).includes(p) && st.panel !== p) st.setPanel(p);
  if (st.openPlan !== planId) st.setOpenPlan(planId);
  showSetting(key);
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
