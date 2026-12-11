import { create } from 'zustand';
import {
  DEFAULTS,
  INITIATORS,
  ME,
  PUBLISHED_AT,
  SEED_OFFERS,
  SEED_OVERRIDES,
  SEED_TESTS,
  checkCode,
  fieldLabel,
  fieldSection,
  initiator,
  plan,
  profileAllows,
  scopeName,
  type Discount,
  type InitiatorId,
  type OfferCard,
  type PlanId,
  type Scope,
  type Section,
  type Test,
  type TestPart,
  type Value,
  type Values,
} from './data';

export type Draft = { defaults: Values; overrides: Record<string, Values>; tests: Test[]; offers: OfferCard[] };
export type Route = 'hub' | 'overview' | 'editor';
export type Tab = 'entry' | 'discounts' | 'tests';
export type Panel = 'offer' | 'paywall' | 'plans' | 'checkout' | 'upgrade';
export const defaultPanel = (s: Scope): Panel => (s === 'manageMembershipOffer' ? 'offer' : s === 'profile' ? 'plans' : 'paywall');
export const panelsFor = (s: Scope): Panel[] => (s === 'profile' ? ['plans'] : s === 'manageMembershipOffer' ? ['offer', 'paywall', 'upgrade'] : ['paywall', 'checkout', 'upgrade']);
export type Viewer = 'new' | 'member';
export type Device = 'mobile' | 'desktop';
export type Theme = 'light' | 'dark';
export type Pv = { viewer: Viewer; cur: PlanId; device: Device; theme: Theme; step: number; full: boolean; compare: boolean };

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
export const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

const seedDraft = (): Draft => ({
  defaults: clone(DEFAULTS),
  overrides: Object.fromEntries([...INITIATORS.map((i) => i.id), 'profile'].map((s) => [s, clone(SEED_OVERRIDES[s as Scope] ?? {})])),
  tests: clone(SEED_TESTS),
  offers: clone(SEED_OFFERS),
});

// which tab a setting lives on. Close links show on the paywall, so they're edited there.
export const panelOf = (k: string): Panel | null =>
  k.startsWith('rollout.') ? null : k.startsWith('plan') ? 'paywall' : k.startsWith('paywall.') || k === 'checkout.dismiss' || k === 'checkout.freeMember' ? 'paywall' : k.startsWith('checkout.') ? 'checkout' : 'upgrade';
// the screen in the preview that goes with each tab
export const stepForPanel = (p: Panel, viewer: Viewer) =>
  p === 'offer' ? 'Offer card' : p === 'plans' ? 'Profile' : p === 'paywall' ? 'Paywall' : p === 'checkout' ? 'Checkout' : viewer === 'new' ? 'Success' : 'Confirm';
// the parts of the flow a test on this entry point can change
export const partsFor = (s: Scope): TestPart[] => panelsFor(s).filter((p): p is TestPart => p === 'paywall' || p === 'checkout' || p === 'upgrade');

// ---------- reading a value ----------
export const testFor = (d: Draft, scope: Scope) => d.tests.find((t) => t.scope === scope && t.status !== 'ended');
// a version only counts in the part its test changes
const variantValues = (d: Draft, scope: Scope, v: string | null): Values | undefined => {
  if (!v) return undefined;
  const t = testFor(d, scope);
  const vals = t?.variants.find((x) => x.id === v)?.values;
  if (!t || !vals) return vals;
  return Object.fromEntries(Object.entries(vals).filter(([k]) => panelOf(k) === t.part));
};
export const versionChanges = (d: Draft, scope: Scope, v: string) => Object.keys(variantValues(d, scope, v) ?? {}).length;

export function get(d: Draft, scope: Scope, key: string, v: string | null = null): Value {
  const vv = variantValues(d, scope, v);
  if (vv && key in vv) return vv[key];
  if (scope !== 'default' && key in (d.overrides[scope] ?? {})) return d.overrides[scope][key];
  return d.defaults[key];
}
export type Source = 'default' | 'override' | 'variant';
export function source(d: Draft, scope: Scope, key: string, v: string | null = null): Source {
  const vv = variantValues(d, scope, v);
  if (vv && key in vv) return 'variant';
  if (scope !== 'default' && key in (d.overrides[scope] ?? {})) return 'override';
  return 'default';
}
// the value one level up (what Reset goes back to)
export function parentValue(d: Draft, scope: Scope, key: string, v: string | null = null): Value {
  if (v && variantValues(d, scope, v)) return get(d, scope, key, null);
  return d.defaults[key];
}
export const getStr = (d: Draft, s: Scope, k: string, v: string | null = null) => (get(d, s, k, v) as string) ?? '';
export const getPlans = (d: Draft, s: Scope, v: string | null = null) => (get(d, s, 'plans.list', v) as PlanId[]) ?? [];

// keys changed at this level
export function changedKeys(d: Draft, scope: Scope, v: string | null = null): string[] {
  const vv = variantValues(d, scope, v);
  if (vv) return Object.keys(vv);
  if (scope === 'default') return [];
  return Object.keys(d.overrides[scope] ?? {});
}
// entry points that change this default key
export const overriddenIn = (d: Draft, key: string) => INITIATORS.filter((i) => key in (d.overrides[i.id] ?? {})).map((i) => i.id);

// ---------- store ----------
type State = Draft & {
  published: Draft;
  publishedAt: string;
  publishedBy: string;
  history: { at: string; by: string; count: number }[];
  route: Route;
  scope: Scope;
  tab: Tab;
  panel: Panel;
  variant: string | null;
  openPlan: PlanId | null;
  openOffer: string | null;
  pv: Pv;
  publishOpen: boolean;
  testOpen: boolean;
  toast: string | null;
  undo: Draft | null;
  codeFilter: string;

  go: (route: Route, scope?: Scope) => void;
  setTab: (t: Tab) => void;
  setPanel: (p: Panel) => void;
  setVariant: (v: string | null) => void;
  setOpenPlan: (p: PlanId | null) => void;
  focusPlan: (p: PlanId) => void;
  setOpenOffer: (id: string | null) => void;
  setPv: (p: Partial<Pv>) => void;
  set: (key: string, value: Value) => void;
  reset: (key: string) => void;
  resetSection: (section: Section) => void;
  resetAll: () => void;
  editOffer: (id: string, patch: Partial<OfferCard>) => void;
  addOffer: () => void;
  removeOffer: (id: string) => void;
  createTest: (scope: InitiatorId, part: TestPart) => void;
  editTest: (id: string, patch: Partial<Test>) => void;
  addVariant: () => void;
  removeVariant: (vid: string) => void;
  setSplit: (vid: string, n: number) => void;
  evenSplit: () => void;
  endTest: (keep: string | null) => void;
  deleteTest: () => void;
  setPublishOpen: (on: boolean) => void;
  setTestOpen: (on: boolean) => void;
  publish: () => void;
  discard: () => void;
  say: (t: string | null) => void;
  undoLast: () => void;
  setCodeFilter: (c: string) => void;
};

export const params = new URLSearchParams(location.search);
function fromHash(): { route: Route; scope: Scope } {
  const m = location.hash.match(/paywall(?:\/([\w]+))?/);
  if (!m) return { route: 'hub', scope: 'default' };
  if (!m[1]) return { route: 'overview', scope: 'default' };
  const s = m[1] as Scope;
  return { route: 'editor', scope: s === 'default' || s === 'profile' || initiator(s) ? s : 'default' };
}
const draftOf = (s: State): Draft => ({ defaults: s.defaults, overrides: s.overrides, tests: s.tests, offers: s.offers });
const today = () => new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const nowStamp = () => `${today()} at ${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;

const start = seedDraft();
const h = fromHash();

export const useStore = create<State>((set, getS) => {
  // write into the right level for the scope (and variant) on screen
  const write = (key: string, value: Value | undefined) =>
    set((s) => {
      const { scope, variant } = s;
      const d = draftOf(s);
      const t = variant ? testFor(d, scope) : undefined;
      if (t && variant) {
        const tests = s.tests.map((x) =>
          x.id !== t.id
            ? x
            : {
                ...x,
                variants: x.variants.map((vr) => {
                  if (vr.id !== variant) return vr;
                  const values = { ...vr.values };
                  if (value === undefined || same(value, get(d, scope, key, null))) delete values[key];
                  else values[key] = value;
                  return { ...vr, values };
                }),
              },
        );
        return { tests };
      }
      if (scope === 'default') return value === undefined ? {} : { defaults: { ...s.defaults, [key]: value } };
      const o = { ...(s.overrides[scope] ?? {}) };
      if (value === undefined || same(value, s.defaults[key])) delete o[key];
      else o[key] = value;
      return { overrides: { ...s.overrides, [scope]: o } };
    });

  const editCurrentTest = (fn: (t: Test) => Test) =>
    set((s) => {
      const t = testFor(draftOf(s), s.scope);
      if (!t) return {};
      return { tests: s.tests.map((x) => (x.id === t.id ? fn(x) : x)) };
    });

  return {
    ...start,
    published: clone(start),
    publishedAt: PUBLISHED_AT,
    publishedBy: 'Aaron Lensch',
    history: [
      { at: PUBLISHED_AT, by: 'Aaron Lensch', count: 4 },
      { at: 'Nov 24, 2026 at 10:02 AM', by: 'Aaron Lensch', count: 1 },
      { at: 'Nov 20, 2026 at 5:47 PM', by: 'Migrated from Firebase', count: 0 },
    ],
    route: h.route,
    scope: h.scope,
    tab: (params.get('tab') as Tab) ?? 'entry',
    panel: panelsFor(h.scope).includes(params.get('edit') as Panel) ? (params.get('edit') as Panel) : defaultPanel(h.scope),
    variant: params.get('v'),
    openPlan: (params.get('plan') as PlanId) ?? null,
    openOffer: params.get('offer') ?? 'mm1',
    pv: {
      viewer: (params.get('viewer') as Viewer) ?? 'new',
      cur: (params.get('cur') as PlanId) ?? 'insider',
      device: (params.get('device') as Device) ?? 'mobile',
      theme: params.get('theme') === 'dark' ? 'dark' : 'light',
      step: Number(params.get('step') ?? 0),
      full: params.get('full') === '1',
      compare: params.get('compare') === '1',
    },
    publishOpen: params.get('publish') === '1',
    testOpen: params.get('test') === '1',
    toast: null,
    undo: null,
    codeFilter: params.get('code') ?? '',

    go: (route, scope = 'default') => {
      location.hash = route === 'hub' ? '/lifecycle-management' : route === 'overview' ? '/lifecycle-management/paywall' : `/lifecycle-management/paywall/${scope}`;
      window.scrollTo(0, 0);
      const s = getS();
      const viewer = scope === 'manageMembershipOffer' ? 'member' : s.pv.viewer === 'member' && s.scope === 'manageMembershipOffer' ? 'new' : s.pv.viewer;
      const cur = scope === 'manageMembershipOffer' && s.pv.cur === 'all_access' ? 'insider' : s.pv.cur;
      const panel = scope !== 'manageMembershipOffer' && s.route === 'editor' && panelsFor(scope).includes(s.panel) && s.panel !== 'offer' ? s.panel : defaultPanel(scope);
      set({ route, scope, panel, variant: null, openPlan: null, testOpen: false, pv: { ...s.pv, viewer, cur, step: 0, compare: false, full: false } });
      // focus follows the place you're on
      if (route === 'editor') requestAnimationFrame(() => document.getElementById('page-title')?.focus({ preventScroll: true }));
    },
    setTab: (tab) => set({ tab }),
    setPanel: (panel) => set({ panel, openPlan: null }),
    setVariant: (variant) => set((s) => ({ variant, pv: { ...s.pv, step: s.pv.step } })),
    setOpenPlan: (openPlan) => set({ openPlan }),
    focusPlan: (openPlan) => {
      set((s) => ({ openPlan, panel: s.scope === 'profile' ? 'plans' : 'paywall' }));
      // after the editor renders, bring the plan card under the top bar
      setTimeout(() => {
        const el = document.getElementById(`plan-${openPlan}`);
        if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 112, behavior: 'smooth' });
      }, 80);
    },
    setOpenOffer: (openOffer) => set({ openOffer }),
    setPv: (p) => set((s) => ({ pv: { ...s.pv, ...p } })),
    set: (key, value) => write(key, value),
    reset: (key) => write(key, undefined),
    resetSection: (section) => {
      const s = getS();
      changedKeys(draftOf(s), s.scope, s.variant)
        .filter((k) => fieldSection(k) === section)
        .forEach((k) => write(k, undefined));
    },
    resetAll: () => {
      const s = getS();
      const keys = changedKeys(draftOf(s), s.scope, s.variant);
      const undo = clone(draftOf(s));
      keys.forEach((k) => write(k, undefined));
      set({ undo, toast: `${keys.length} ${keys.length === 1 ? 'change' : 'changes'} reset.` });
    },
    editOffer: (id, patch) => set((s) => ({ offers: s.offers.map((o) => (o.id === id ? { ...o, ...patch } : o)) })),
    addOffer: () =>
      set((s) => {
        const id = 'mm' + Date.now().toString(36);
        return {
          openOffer: id,
          offers: [
            ...s.offers,
            {
              id,
              on: false,
              sourcePlans: ['insider'],
              targetPlan: 'insider_plus',
              image: '',
              alt: '',
              badge: { show: false, text: '', style: 'inverse' },
              headline: '',
              details: '',
              cta: 'Upgrade Now',
              discountBadge: false,
            },
          ],
        };
      }),
    removeOffer: (id) => set((s) => ({ undo: clone(draftOf(s)), toast: 'Card deleted.', offers: s.offers.filter((o) => o.id !== id) })),

    createTest: (scope, part) =>
      set((s) => ({
        scope,
        route: 'editor',
        variant: 'b',
        panel: part,
        testOpen: true,
        tests: [
          ...s.tests.filter((t) => !(t.scope === scope && t.status === 'ended')),
          {
            id: 't' + Date.now().toString(36),
            scope,
            name: 'New test',
            part,
            status: 'draft',
            variants: [
              { id: 'a', name: 'Original', split: 50, values: {} },
              { id: 'b', name: 'Version B', split: 50, values: {} },
            ],
          },
        ],
      })),
    editTest: (id, patch) => set((s) => ({ tests: s.tests.map((t) => (t.id === id ? { ...t, ...patch } : t)) })),
    addVariant: () => {
      const s = getS();
      const t = testFor(draftOf(s), s.scope);
      if (!t) return;
      const letter = String.fromCharCode(97 + t.variants.length);
      editCurrentTest((x) => {
        const n = x.variants.length + 1;
        const even = Math.floor(100 / n);
        const variants = [...x.variants, { id: letter, name: `Version ${letter.toUpperCase()}`, split: 0, values: {} }].map((v, i) => ({ ...v, split: i === 0 ? 100 - even * (n - 1) : even }));
        return { ...x, variants };
      });
      set({ variant: letter });
    },
    removeVariant: (vid) => {
      editCurrentTest((x) => ({ ...x, variants: x.variants.filter((v) => v.id !== vid) }));
      if (getS().variant === vid) set({ variant: null });
    },
    setSplit: (vid, n) => editCurrentTest((x) => ({ ...x, variants: x.variants.map((v) => (v.id === vid ? { ...v, split: Math.max(0, Math.min(100, Math.round(n))) } : v)) })),
    evenSplit: () =>
      editCurrentTest((x) => {
        const n = x.variants.length;
        const even = Math.floor(100 / n);
        return { ...x, variants: x.variants.map((v, i) => ({ ...v, split: i === 0 ? 100 - even * (n - 1) : even })) };
      }),
    endTest: (keep) => {
      const s = getS();
      const t = testFor(draftOf(s), s.scope);
      if (!t) return;
      // keeping a variant moves its changes onto the entry point
      if (keep) {
        const vr = t.variants.find((v) => v.id === keep);
        if (vr) {
          set({ variant: null });
          Object.entries(variantValues(draftOf(s), s.scope, vr.id) ?? {}).forEach(([k, v]) => write(k, v));
        }
      }
      set((st) => ({ variant: null, testOpen: false, tests: st.tests.map((x) => (x.id === t.id ? { ...x, status: 'ended' } : x)) }));
    },
    deleteTest: () => {
      const s = getS();
      const t = testFor(draftOf(s), s.scope);
      if (!t) return;
      set((st) => ({ undo: clone(draftOf(st)), toast: 'Test deleted.', variant: null, testOpen: false, tests: st.tests.filter((x) => x.id !== t.id) }));
    },
    setPublishOpen: (publishOpen) => set({ publishOpen }),
    setTestOpen: (testOpen) => set({ testOpen }),
    publish: () =>
      set((s) => {
        const count = changes(s).length;
        const at = nowStamp();
        const tests = s.tests.map((t) => (t.status === 'live' && !t.started ? { ...t, started: today() } : t));
        const d = { ...draftOf(s), tests };
        return {
          tests,
          published: clone(d),
          publishedAt: at,
          publishedBy: ME,
          history: [{ at, by: ME, count }, ...s.history],
          publishOpen: false,
          toast: `Published ${count} ${count === 1 ? 'change' : 'changes'}. Live on the web in about a minute.`,
        };
      }),
    discard: () => set((s) => ({ ...clone(s.published), undo: clone(draftOf(s)), publishOpen: false, variant: null, toast: 'Changes discarded.' })),
    say: (toast) => set({ toast, undo: null }),
    undoLast: () => set((s) => (s.undo ? { ...clone(s.undo), undo: null, toast: null } : {})),
    setCodeFilter: (codeFilter) => set({ codeFilter }),
  };
});

window.addEventListener('hashchange', () => {
  const h = fromHash();
  const s = useStore.getState();
  if (h.route !== s.route || h.scope !== s.scope) useStore.setState({ ...h, panel: defaultPanel(h.scope), variant: null, openPlan: null });
});

// keep the URL shareable: every view can be opened straight from a link
useStore.subscribe((s) => {
  document.title = s.route === 'editor' ? `${scopeName(s.scope)} · Paywall & Checkout` : 'DW CMS – Paywall & Checkout';
  const q = new URLSearchParams();
  if (s.route === 'overview' && s.tab !== 'entry') q.set('tab', s.tab);
  if (s.route === 'overview' && s.tab === 'discounts' && s.codeFilter) q.set('code', s.codeFilter);
  if (s.route === 'editor') {
    if (s.panel !== defaultPanel(s.scope)) q.set('edit', s.panel);
    if (s.variant) q.set('v', s.variant);
    if (s.openPlan) q.set('plan', s.openPlan);
    if (s.pv.viewer !== 'new') q.set('viewer', s.pv.viewer);
    if (s.pv.viewer === 'member') q.set('cur', s.pv.cur);
    if (s.pv.device !== 'mobile') q.set('device', s.pv.device);
    if (s.pv.theme === 'dark') q.set('theme', 'dark');
    if (s.pv.step) q.set('step', String(s.pv.step));
    if (s.pv.full) q.set('full', '1');
    if (s.pv.compare) q.set('compare', '1');
    if (s.testOpen) q.set('test', '1');
  }
  if (s.publishOpen) q.set('publish', '1');
  const next = (q.toString() ? '?' + q : '') + location.hash;
  if (next !== location.search + location.hash) history.replaceState(null, '', location.pathname + next);
});

export const useDraft = (): Draft => {
  const defaults = useStore((s) => s.defaults);
  const overrides = useStore((s) => s.overrides);
  const tests = useStore((s) => s.tests);
  const offers = useStore((s) => s.offers);
  return { defaults, overrides, tests, offers };
};

// ---------- publishing ----------
export type Change = { scope: Scope | 'tests' | 'offers'; where: string; label: string; before: string; after: string };

export function show(v: Value | undefined): string {
  if (v === undefined) return '—';
  if (v === null) return 'None';
  if (typeof v === 'boolean') return v ? 'On' : 'Off';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'string') {
    if (v === '') return 'Empty';
    const named: Record<string, string> = { whole: 'Whole dollars', charm: 'Charm (.99)', decimal: 'With cents (.00)' };
    return named[v] ?? (PLAN_IDS.includes(v) ? plan(v as PlanId).name : v);
  }
  if (Array.isArray(v)) return v.map((x) => (['card', 'apple', 'google'].includes(x) ? { card: 'Card', apple: 'Apple Pay', google: 'Google Pay' }[x as 'card'] : plan(x as PlanId)?.name ?? x)).join(', ') || 'None';
  if ('style' in v) return v.style === 'none' ? 'No badge' : `${v.text} (${v.style})`;
  if ('code' in v) return `${v.code} · ${v.pct}% off`;
  return JSON.stringify(v);
}

export function changes(s: Draft & { published: Draft }): Change[] {
  const out: Change[] = [];
  const p = s.published;
  for (const k of Object.keys(s.defaults)) if (!same(s.defaults[k], p.defaults[k])) out.push({ scope: 'default', where: 'Default', label: fieldLabel(k), before: show(p.defaults[k]), after: show(s.defaults[k]) });
  for (const sc of Object.keys(s.overrides)) {
    const a = s.overrides[sc] ?? {};
    const b = p.overrides[sc] ?? {};
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (same(a[k], b[k])) continue;
      out.push({
        scope: sc as Scope,
        where: scopeName(sc as Scope),
        label: fieldLabel(k),
        before: k in b ? show(b[k]) : `Default (${show(p.defaults[k])})`,
        after: k in a ? show(a[k]) : `Default (${show(s.defaults[k])})`,
      });
    }
  }
  for (const t of s.tests) {
    const old = p.tests.find((x) => x.id === t.id);
    const where = `${scopeName(t.scope)} test`;
    if (!old) out.push({ scope: 'tests', where, label: t.name, before: 'No test', after: t.status === 'live' ? 'Starts' : 'Draft' });
    else if (!same(old, t)) {
      if (old.status !== t.status) out.push({ scope: 'tests', where, label: t.name, before: cap(old.status), after: t.status === 'ended' ? 'Ends' : t.status === 'live' ? 'Starts' : 'Draft' });
      if (!same(old.variants, t.variants)) out.push({ scope: 'tests', where, label: 'Variants and split', before: old.variants.map((v) => `${v.name} ${v.split}%`).join(' · '), after: t.variants.map((v) => `${v.name} ${v.split}%`).join(' · ') });
    }
  }
  for (const t of p.tests) if (!s.tests.find((x) => x.id === t.id)) out.push({ scope: 'tests', where: `${scopeName(t.scope)} test`, label: t.name, before: cap(t.status), after: 'Deleted' });
  for (const o of s.offers) {
    const old = p.offers.find((x) => x.id === o.id);
    if (!old) out.push({ scope: 'offers', where: 'Manage Membership', label: 'Offer card', before: 'None', after: o.headline || 'New card' });
    else if (!same(old, o)) out.push({ scope: 'offers', where: 'Manage Membership', label: `Offer card “${o.headline || old.headline}”`, before: 'Saved', after: 'Edited' });
  }
  for (const o of p.offers) if (!s.offers.find((x) => x.id === o.id)) out.push({ scope: 'offers', where: 'Manage Membership', label: `Offer card “${o.headline}”`, before: 'Saved', after: 'Deleted' });
  return out;
}
const PLAN_IDS = ['reader', 'insider', 'insider_plus', 'all_access', 'lifetime'];
const cap = (x: string) => x[0].toUpperCase() + x.slice(1);

export type Issue = { level: 'error' | 'warn'; scope: Scope; text: string; plan?: PlanId };
export function issues(d: Draft): Issue[] {
  const out: Issue[] = [];
  const scopes: Scope[] = ['default', ...INITIATORS.map((i) => i.id), 'profile'];
  for (const sc of scopes) {
    const t = sc === 'default' || sc === 'profile' ? undefined : testFor(d, sc);
    const vids: (string | null)[] = [null, ...(t ? t.variants.filter((v) => v.id !== 'a').map((v) => v.id) : [])];
    for (const v of vids) {
      const tag = v ? ` (${t!.variants.find((x) => x.id === v)!.name})` : '';
      const list = sc === 'default' ? (['reader', 'insider', 'insider_plus', 'all_access', 'lifetime'] as PlanId[]) : getPlans(d, sc, v);
      if (sc !== 'default' && list.length === 0) out.push({ level: 'error', scope: sc, text: `${scopeName(sc)}${tag} shows no plans.` });
      for (const id of list) {
        const disc = get(d, sc, `plan.${id}.discount`, v) as Discount;
        const c = checkCode(disc, id);
        if (!c || c.state === 'ok') continue;
        const name = getStr(d, sc, `plan.${id}.title`, v);
        const text =
          c.state === 'missing'
            ? `“${disc!.code}” isn’t a code in Recurly (${name}).`
            : c.state === 'plan'
              ? `“${disc!.code}” doesn’t apply to ${plan(id).name} in Recurly.`
              : `“${disc!.code}” takes ${c.pct}% off in Recurly, not ${disc!.pct}% (${name}).`;
        // a default discount problem is reported once, on Default
        if (sc !== 'default' && !v && !(`plan.${id}.discount` in (d.overrides[sc] ?? {}))) continue;
        if (v && !(`plan.${id}.discount` in (t!.variants.find((x) => x.id === v)!.values))) continue;
        out.push({ level: 'error', scope: sc, plan: id, text: `${scopeName(sc)}${tag}: ${text}` });
      }
    }
    if (t) {
      const total = t.variants.reduce((a, v) => a + v.split, 0);
      if (total !== 100) out.push({ level: 'error', scope: sc, text: `${scopeName(sc)} test: the split adds up to ${total}%, it has to be 100%.` });
      const empty = t.variants.filter((v) => v.id !== 'a' && versionChanges(d, sc, v.id) === 0);
      if (empty.length) out.push({ level: 'warn', scope: sc, text: `${scopeName(sc)} test: ${empty.map((v) => v.name).join(', ')} is the same as the original.` });
    }
  }
  for (const o of d.offers) {
    if (!o.on) continue;
    const bad = o.sourcePlans.filter((p) => plan(p).rank >= plan(o.targetPlan).rank);
    if (bad.length) out.push({ level: 'error', scope: 'manageMembershipOffer', text: `Offer card: ${bad.map((p) => plan(p).name).join(', ')} members can’t upgrade to ${plan(o.targetPlan).name}.` });
    if (!o.headline.trim()) out.push({ level: 'error', scope: 'manageMembershipOffer', text: 'Offer card: add a headline.' });
    if (o.image && !o.alt.trim()) out.push({ level: 'warn', scope: 'manageMembershipOffer', text: 'Offer card: the image has no alt text.' });
  }
  return out;
}

// the tab title on first load
{
  const s0 = useStore.getState();
  document.title = s0.route === 'editor' ? `${scopeName(s0.scope)} · Paywall & Checkout` : 'DW CMS – Paywall & Checkout';
}
