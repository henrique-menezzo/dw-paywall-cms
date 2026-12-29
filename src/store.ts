import { create } from 'zustand';
import {
  AB,
  AB_CHECKOUT,
  CHECKOUT,
  DEFAULTS,
  EDITION,
  LAYOUT_NAMES,
  INITIATORS,
  ME,
  PUBLISHED_AT,
  SEED_OFFERS,
  OWN,
  SEED_TESTS,
  canChange,
  checkCode,
  fieldLabel,
  fieldSection,
  offerName,
  initiator,
  plan,
  profileAllows,
  scopeName,
  HOME,
  SAVED_FIELDS,
  SEED_SAVED,
  type BadgeStyle,
  type Discount,
  type Edition,
  type InitiatorId,
  type Layout,
  type OfferCard,
  type PlanId,
  type SavedPlan,
  type Scope,
  type Section,
  type Test,
  type Value,
  type Values,
} from './data';

import { ctxOf, fromHow, helpSlice, howParam, type HelpSlice } from './help/slice';
import { topicById } from './help/topics';

export type Draft = { defaults: Values; overrides: Record<string, Values>; tests: Test[]; offers: OfferCard[] };
export type Route = 'overview' | 'editor' | 'help';
export type Panel = 'offer' | 'paywall' | 'plans' | 'checkout' | 'success';
export const defaultPanel = (s: Scope): Panel => (s === 'profile' ? 'plans' : s === 'manageMembershipOffer' && CHECKOUT ? 'offer' : 'paywall');
// v = the version of a test. Before V4 it only has a paywall of its own
export const panelsFor = (s: Scope, v: string | null = null): Panel[] =>
  s === 'profile' ? ['plans'] : !CHECKOUT || (v && !AB_CHECKOUT) ? ['paywall'] : [...(s === 'manageMembershipOffer' ? (['offer'] as Panel[]) : []), 'paywall', 'checkout', 'success'];
// who the preview is on. anon = no account. new and saved = free account, without and with a card on file.
// nocard and member = paid plan, without and with a card on file
export type Viewer = 'anon' | 'new' | 'saved' | 'nocard' | 'member';
export const isMember = (v: Viewer) => v === 'member' || v === 'nocard';
export const hasCard = (v: Viewer) => v === 'member' || v === 'saved';
export const withCard = (v: Viewer, on: boolean): Viewer => (isMember(v) ? (on ? 'member' : 'nocard') : on ? 'saved' : 'new');
// Manage Membership and Profile are only for members. The card stays the way you had it
export const viewerOn = (s: Scope, v: Viewer): Viewer => (s === 'profile' ? 'member' : s === 'manageMembershipOffer' && !isMember(v) ? (hasCard(v) ? 'member' : 'nocard') : v);
export type Device = 'mobile' | 'desktop';
export type Theme = 'light' | 'dark';
export type Person = { viewer: Viewer; cur: PlanId };
// `back` is who you picked, while the preview is on someone else to show something they don't see
export type Pv = { viewer: Viewer; cur: PlanId; device: Device; theme: Theme; step: number; full: boolean; compare: boolean; diff: string | null; back: Person | null };

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
export const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

const seedDraft = (): Draft => ({
  defaults: clone(DEFAULTS),
  overrides: Object.fromEntries([...INITIATORS.map((i) => i.id), 'profile'].map((s) => [s, {}])),
  tests: AB ? clone(SEED_TESTS) : [],
  offers: clone(SEED_OFFERS),
});

// ---------- history ----------
// Every publish keeps a full copy, so any of them can be compared with what's live and brought back.
export type Release = { id: string; at: string; by: string; note?: string; snap: Draft };

// the versions before the one that's live, built backwards from it
function seedHistory(live: Draft): Release[] {
  const from = (d: Draft, fn: (x: Draft) => void) => {
    const x = clone(d);
    fn(x);
    return x;
  };
  const sale = from(live, (x) => {
    x.defaults['paywall.title'] = 'Black Friday: 52% Off';
    for (const id of ['insider_plus', 'all_access']) {
      x.defaults[`plan.${id}.discount`] = { code: 'bf', pct: 52 };
      if (CHECKOUT) x.defaults[`plan.${id}.discountBadge`] = true;
    }
    x.overrides.homepage['paywall.title'] = 'Our Biggest Sale of the Year';
  });
  // before the pop-up, every initiator opened a drawer. Articles always had their own
  const saleInDrawer = from(sale, (x) => {
    x.defaults['paywall.layout'] = 'drawer';
    x.tests = [];
  });
  const first = from(saleInDrawer, (x) => {
    delete x.overrides.homepage['paywall.title'];
    for (const k of Object.keys(x.defaults)) if (/title$|discount(Badge)?$/.test(k)) x.defaults[k] = clone(live.defaults[k]);
  });
  return [
    { id: 'dec3', at: PUBLISHED_AT, by: 'Aaron Lensch', note: 'End of Black Friday', snap: clone(live) },
    { id: 'dec1', at: 'Dec 1, 2026 at 9:00 AM', by: 'Aaron Lensch', note: 'Pop-up turned on', snap: sale },
    { id: 'nov24', at: 'Nov 24, 2026 at 10:02 AM', by: 'Aaron Lensch', note: 'Black Friday', snap: saleInDrawer },
    { id: 'nov20', at: 'Nov 20, 2026 at 5:47 PM', by: 'Moved from Firebase', snap: first },
  ];
}
// "Dec 1" is enough to tell versions apart in a sentence
export const shortDate = (at: string) => at.replace(/, \d{4} at .*$/, '');

// The link that skips the offer: members see it on the drawer, everyone else after they subscribe.
// The pop-up and the split drawer only have the X, so there it's edited with the offer.
export const skipOnPaywall = (d: Draft, scope: Scope, v: string | null = null) => get(d, scope, 'paywall.layout', v) === 'drawer';
// the tab a setting lives on. Close links show on the paywall, so they're edited there.
export function panelFor(d: Draft, scope: Scope, k: string, v: string | null = null): Panel {
  if (scope === 'profile') return 'plans';
  if (k === 'checkout.dismiss') return skipOnPaywall(d, scope, v) ? 'paywall' : 'success';
  if (k.startsWith('plan') || k.startsWith('paywall.') || k.startsWith('rollout.') || k === 'checkout.freeMember') return 'paywall';
  // the message, and the offer that can come with it
  return k === 'checkout.success' || k === 'upgrade.success' || k.startsWith('upgrade.offer') ? 'success' : 'checkout';
}
// the screen in the preview that goes with each tab
export const stepForPanel = (p: Panel) => ({ offer: 'Offer card', plans: 'Profile', paywall: 'Paywall', checkout: 'Checkout', success: 'Success' })[p];

// ---------- reading a value ----------
export const testFor = (d: Draft, scope: Scope) => d.tests.find((t) => t.scope === scope && t.status !== 'ended');
const variantValues = (d: Draft, scope: Scope, v: string | null): Values | undefined => (v ? testFor(d, scope)?.variants.find((x) => x.id === v)?.values : undefined);
export const versionChanges = (d: Draft, scope: Scope, v: string) => Object.keys(variantValues(d, scope, v) ?? {}).length;
// the parts of the flow a version changes, in order: Paywall, Checkout, Success
export function versionParts(d: Draft, scope: Scope, v: string): string[] {
  const hit = new Set(Object.keys(variantValues(d, scope, v) ?? {}).map((k) => panelFor(d, scope, k, v)));
  return (['paywall', 'checkout', 'success'] as Panel[]).filter((p) => hit.has(p)).map((p) => cap(p));
}
// how much of everyone the test reaches: with the pop-up, only the people it's shown to
export const testReach = (d: Draft, scope: Scope) => (get(d, scope, 'paywall.layout') === 'modal' ? Number(get(d, scope, 'rollout.traffic')) : 100);
// the same share for each version. What doesn't divide goes to the original
const evenly = (list: Test['variants']) => {
  const even = Math.floor(100 / list.length);
  return list.map((v, i) => ({ ...v, split: i === 0 ? 100 - even * (list.length - 1) : even }));
};
export const ofEveryone = (split: number, reach: number) => Math.round(split * reach) / 100;

// what a place has before anyone changes it: its own text and plans when it comes with them, the default for the rest
export function startsAs(d: Draft, scope: Scope, key: string): Value {
  const own = OWN[scope];
  return own && key in own ? own[key] : d.defaults[key];
}
export function get(d: Draft, scope: Scope, key: string, v: string | null = null): Value {
  const vv = variantValues(d, scope, v);
  if (vv && key in vv) return vv[key];
  if (scope !== 'default' && key in (d.overrides[scope] ?? {})) return d.overrides[scope][key];
  return startsAs(d, scope, key);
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
  return startsAs(d, scope, key);
}
export const getStr = (d: Draft, s: Scope, k: string, v: string | null = null) => (get(d, s, k, v) as string) ?? '';
export const getPlans = (d: Draft, s: Scope, v: string | null = null) => (get(d, s, 'plans.list', v) as PlanId[]) ?? [];

const ORDER = Object.keys(DEFAULTS);
// keys changed at this level
export function changedKeys(d: Draft, scope: Scope, v: string | null = null): string[] {
  const vv = variantValues(d, scope, v);
  const keys = vv ? Object.keys(vv) : scope === 'default' ? [] : Object.keys(d.overrides[scope] ?? {});
  // in the order of the flow, so the list reads like the screen
  return keys.sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
}
// initiators that change this default key
export const overriddenIn = (d: Draft, key: string) => INITIATORS.filter((i) => key in (d.overrides[i.id] ?? {})).map((i) => i.id);

// ---------- the same overrides on another initiator ----------
// On Manage Membership everyone already has a plan, so what only subscribers see isn't there
const usedOn = (scope: Scope, k: string) => scope !== 'manageMembershipOffer' || !(k === 'paywall.title' || k === 'checkout.freeMember' || k === 'checkout.success' || k.startsWith('upgrade.offer') || k.endsWith('.discount'));
// used: the ones that exist there. changes: the ones that would change something. replaces: the ones it already
// sets its own way. hidden: plans they're about that it doesn't show
export function applyEffect(d: Draft, from: Scope, keys: string[], to: Scope) {
  const src = d.overrides[from] ?? {};
  const own = d.overrides[to] ?? {};
  const used = keys.filter((k) => usedOn(to, k));
  const changes = used.filter((k) => !same(own[k], src[k]) && !same(get(d, to, k), src[k]));
  const plans = (used.includes('plans.list') ? src['plans.list'] : getPlans(d, to)) as PlanId[];
  const hidden = [...new Set(changes.map((k) => k.match(/^plan\.(\w+)\./)?.[1] as PlanId | undefined))].filter((id): id is PlanId => !!id && !plans.includes(id));
  return { used, changes, replaces: changes.filter((k) => k in own), hidden: hidden.map((id) => plan(id).name) };
}

// ---------- scheduled changes ----------
// A schedule keeps only what it changes, with the value before and after, so it can go live on a date and come back on another.
type Patch = Record<string, { from: unknown; to: unknown }>;
export type Scheduled = { id: string; at: number; until: number | null; by: string; list: Change[]; patch: Patch; running: boolean };
export type When = { later: boolean; at: string; until: string };
type Undo = Draft & { scheduled?: Scheduled[]; saved?: SavedPlan[] };

function flat(d: Draft): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k in d.defaults) out[`default|${k}`] = d.defaults[k];
  for (const sc in d.overrides) for (const k in d.overrides[sc]) out[`${sc}|${k}`] = d.overrides[sc][k];
  for (const t of d.tests) out[`test:${t.id}`] = t;
  for (const o of d.offers) out[`offer:${o.id}`] = o;
  return out;
}
function patchBetween(before: Draft, after: Draft): Patch {
  const a = flat(before);
  const b = flat(after);
  const out: Patch = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (!same(a[k], b[k])) out[k] = { from: a[k], to: b[k] };
  return clone(out);
}
// only: leave a path alone when it no longer has this side's value (someone edited it since)
function applyPatch(d: Draft, patch: Patch, side: 'from' | 'to', only?: 'from' | 'to'): Draft {
  const next = clone(d);
  const now = flat(d);
  const put = <T extends { id: string }>(list: T[], id: string, x: T | undefined) => {
    const i = list.findIndex((y) => y.id === id);
    if (x === undefined) return list.filter((y) => y.id !== id);
    return i < 0 ? [...list, x] : list.map((y) => (y.id === id ? x : y));
  };
  for (const [path, c] of Object.entries(patch)) {
    if (only && !same(now[path], c[only])) continue;
    const val = clone(c[side] ?? null);
    const gone = c[side] === undefined;
    if (path.startsWith('test:')) next.tests = put(next.tests, path.slice(5), gone ? undefined : (val as Test));
    else if (path.startsWith('offer:')) next.offers = put(next.offers, path.slice(6), gone ? undefined : (val as OfferCard));
    else {
      const [sc, k] = path.split('|');
      const at = sc === 'default' ? next.defaults : (next.overrides[sc] ??= {});
      if (gone) delete at[k];
      else at[k] = val as Value;
    }
  }
  return next;
}
// the part of a patch that belongs to one place, with its test and its offer cards
function partOf(patch: Patch, scope: Scope, a: Draft, b: Draft): Patch {
  const tests = [...a.tests, ...b.tests].filter((t) => t.scope === scope).map((t) => `test:${t.id}`);
  return Object.fromEntries(Object.entries(patch).filter(([k]) => k.startsWith(`${scope}|`) || tests.includes(k) || (scope === 'manageMembershipOffer' && k.startsWith('offer:'))));
}
// One place looks the way it did, with everything else as it is now. What it got from Default back then
// comes along as an override wherever Default says something else today.
function placeBack(d: Draft, old: Draft, scope: Scope): Draft {
  const next = applyPatch(d, partOf(patchBetween(d, old), scope, d, old), 'to');
  if (scope === 'default') return next;
  const own: Values = {};
  for (const k of new Set([...Object.keys(old.defaults), ...Object.keys(old.overrides[scope] ?? {})])) {
    if (scope === 'profile' && !profileAllows(k)) continue;
    const was = get(old, scope, k);
    if (was !== undefined && !same(was, startsAs(d, scope, k))) own[k] = clone(was);
  }
  next.overrides[scope] = own;
  return next;
}
let ids = 0;
const newId = () => `r${Date.now().toString(36)}${ids++}`;
const pad = (n: number) => String(n).padStart(2, '0');
// what a date and time field takes
export const toField = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export const dayTime = (t: number) => {
  const d = new Date(t);
  const year = d.getFullYear() === new Date().getFullYear() ? undefined : ('numeric' as const);
  return `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year })} at ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
};
const morning = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(9, 0, 0, 0);
  return toField(d.getTime());
};
export const defaultWhen = (): When => ({ later: false, at: morning(1), until: '' });
export function whenError(w: When): string | null {
  if (!w.later) return null;
  const at = Date.parse(w.at);
  if (!at) return 'Pick the day it starts.';
  if (at <= Date.now()) return 'Pick a start that’s still ahead.';
  if (w.until && !(Date.parse(w.until) > at)) return 'The end has to come after the start.';
  return null;
}
export const scheduledIn = (list: Scheduled[], scope: Scope) => list.filter((x) => Object.keys(x.patch).some((k) => k.startsWith(`${scope}|`)));

// ---------- store ----------
export type State = Draft & HelpSlice & {
  published: Draft;
  publishedAt: string;
  publishedBy: string;
  history: Release[]; // newest first, so the first one is what's live
  historyOpen: string | null; // the version being looked at. 'draft' = your changes, not published yet
  route: Route;
  scope: Scope;
  panel: Panel;
  variant: string | null;
  openPlan: PlanId | null;
  openOffer: string | null;
  pv: Pv;
  publishOpen: boolean;
  testOpen: boolean;
  applyFrom: InitiatorId | null; // the initiator whose overrides are being applied to others
  toast: string | null;
  undo: Undo | null;
  canEdit: boolean; // false = view only
  saved: SavedPlan[]; // plans kept to use again. Not part of what's published
  scheduled: Scheduled[];
  when: When;

  go: (route: Route, scope?: Scope) => void;
  setPanel: (p: Panel) => void;
  setVariant: (v: string | null) => void;
  setOpenPlan: (p: PlanId | null) => void;
  setOpenOffer: (id: string | null) => void;
  setPv: (p: Partial<Pv>) => void;
  set: (key: string, value: Value) => void;
  reset: (key: string) => void;
  resetSection: (section: Section) => void;
  resetAll: () => void;
  editOffer: (id: string, patch: Partial<OfferCard>) => void;
  addOffer: () => void;
  removeOffer: (id: string) => void;
  resetIn: (scope: Scope, keys: string[]) => void;
  setApplyFrom: (id: InitiatorId | null) => void;
  applyOverrides: (from: InitiatorId, keys: string[], to: InitiatorId[]) => void;
  putPlan: (id: PlanId, from: SavedPlan | 'plain' | null) => void;
  savePlan: (id: PlanId) => void;
  createTest: (scope: InitiatorId) => void;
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
  openHistory: (id?: string) => void;
  closeHistory: () => void;
  restore: (id: string, only: Scope) => void;
  discard: () => void;
  setCanEdit: (on: boolean) => void;
  setWhen: (w: Partial<When>) => void;
  schedule: () => void;
  editSchedule: (id: string) => void;
  cancelSchedule: (id: string) => void;
  runSchedule: () => void;
  say: (t: string | null) => void;
  undoLast: () => void;
};

export const params = new URLSearchParams(location.search);
// Success used to be called Upgrade, and links to it are still around
const edit = (params.get('edit') === 'upgrade' ? 'success' : params.get('edit')) as Panel;
function fromHash(): { route: Route; scope: Scope } {
  if (/^#\/help\b/.test(location.hash)) return { route: 'help', scope: 'default' };
  // links from when it was under Lifecycle Management (/paywall) still open
  const m = location.hash.match(/paywalls?(?:\/([\w]+))?/);
  if (!m?.[1]) return { route: 'overview', scope: 'default' };
  const s = m[1] as Scope;
  return { route: 'editor', scope: s === 'default' || s === 'profile' || initiator(s) ? s : 'default' };
}
const draftOf = (s: State): Draft => ({ defaults: s.defaults, overrides: s.overrides, tests: s.tests, offers: s.offers });
const today = () => new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const nowStamp = () => `${today()} at ${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;

// ---------- V1 to V4 ----------
// They're four pages, so what someone changed (and where they had scrolled to) travels with them from one to the other.
// What the next one doesn't have yet waits, and is back when they are.
const CARRY = 'dw-paywall-carry';
type Diff = Record<string, Value | null>;
type Carry = { from?: Edition; defaults: Values; overrides: Record<string, { set: Diff; gone: string[] }>; offers?: OfferCard[]; tests?: Test[]; saved?: SavedPlan[]; y: number };
const some = (o: Values, keep: (k: string) => boolean): Values => Object.fromEntries(Object.entries(o).filter(([k]) => keep(k)));
let waiting: Carry | null = null;
const diffOf = (now: Values, was: Values) => ({
  set: Object.fromEntries(Object.entries(now).filter(([k, v]) => !same(v, was[k]))) as Diff,
  gone: Object.keys(was).filter((k) => !(k in now)),
});
export function openEdition(n: Edition) {
  const s = useStore.getState();
  const later = (o: Values | undefined) => some(o ?? {}, (k) => !canChange(k));
  // the sample test has its own names in each version, so only names somebody wrote come along
  const sample = (id: string) => start.tests.find((t) => t.id === id);
  const named = (name: string, was: string | undefined) => (name === was ? '' : name);
  const carry: Carry = {
    // the last one that could change everything its tests have
    from: AB_CHECKOUT || !waiting?.tests ? EDITION : waiting.from,
    defaults: { ...later(waiting?.defaults), ...(diffOf(s.defaults, start.defaults).set as Values) },
    overrides: Object.fromEntries(
      Object.entries(s.overrides).map(([sc, o]) => {
        const x = diffOf(o, start.overrides[sc] ?? {});
        return [sc, { set: { ...later(waiting?.overrides[sc]?.set as Values), ...x.set }, gone: x.gone }];
      }),
    ),
    offers: CHECKOUT ? (same(s.offers, start.offers) ? undefined : s.offers) : waiting?.offers,
    tests: !AB ? waiting?.tests : same(s.tests, start.tests) && !waiting?.tests ? undefined : s.tests.map((t) => ({
            ...t,
            name: named(t.name, sample(t.id)?.name),
            variants: t.variants.map((v) => ({ ...v, name: named(v.name, sample(t.id)?.variants.find((x) => x.id === v.id)?.name), values: { ...laterIn(t.id, v.id), ...v.values } })),
          })),
    saved: s.saved.map((x) => ({ ...x, values: { ...waiting?.saved?.find((y) => y.id === x.id)?.values, ...x.values } })),
    y: window.scrollY,
  };
  try {
    sessionStorage.setItem(CARRY, JSON.stringify(carry));
  } catch {
    // no storage: it opens fresh
  }
  const q = new URLSearchParams(location.search);
  if (n === 1) {
    // V1 has no versions to be on
    if (q.has('v')) q.delete('diff');
    for (const k of ['v', 'compare', 'test']) q.delete(k);
  }
  // each one has its own screens, so it opens on the first
  if (n >= 3 !== CHECKOUT) q.delete('step');
  location.assign(`${import.meta.env.BASE_URL}${n > 1 ? `v${n}/` : ''}${q.size ? `?${q}` : ''}${location.hash}`);
}
// what a version changes that can't be changed here: what came along with it, or what the sample test has
const laterIn = (test: string, v: string): Values => some(waiting?.tests?.find((t) => t.id === test)?.variants.find((x) => x.id === v)?.values ?? {}, (k) => !canChange(k, true));
function carried(seed: Draft): Draft & { saved: SavedPlan[] } {
  try {
    const c = JSON.parse(sessionStorage.getItem(CARRY) ?? 'null') as Carry | null;
    sessionStorage.removeItem(CARRY);
    if (!c) return { ...seed, saved: SEED_SAVED };
    waiting = c;
    requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo(0, c.y)));
    const d = clone(seed);
    const now = (o: Values) => some(o, (k) => canChange(k));
    Object.assign(d.defaults, now(c.defaults));
    for (const [sc, o] of Object.entries(c.overrides)) {
      d.overrides[sc] = { ...d.overrides[sc], ...now(o.set as Values) };
      // the sample test starts Episode somewhere else, so a change there can be no change here
      for (const k in d.overrides[sc]) if (same(d.overrides[sc][k], startsAs(d, sc as Scope, k))) delete d.overrides[sc][k];
      for (const k of o.gone) delete d.overrides[sc][k];
    }
    if (c.offers && CHECKOUT) d.offers = c.offers;
    if (c.tests && AB)
      d.tests = c.tests.map((t) => {
        const was = seed.tests.find((x) => x.id === t.id);
        return {
          ...t,
          name: t.name || (was?.name ?? 'Test'),
          variants: t.variants.map((v) => {
            const old = was?.variants.find((x) => x.id === v.id);
            return { ...v, name: v.name || (old?.name ?? 'Version'), values: { ...(c.from && c.from < 4 ? some(old?.values ?? {}, (k) => !canChange(k, true, c.from)) : {}), ...some(v.values, (k) => canChange(k, true)) } };
          }),
        };
      });
    // a plan saved in another version can have a price field this one doesn't
    const saved = (c.saved ?? SEED_SAVED).map((x) => ({ ...x, values: Object.fromEntries(SAVED_FIELDS.map((f) => [f, x.values[f] ?? DEFAULTS[`plan.${x.base}.${f}`]])) }));
    return { ...d, saved };
  } catch {
    return { ...seed, saved: SEED_SAVED };
  }
}

const start = seedDraft();
const h = fromHash();

export const useStore = create<State>((set, getS) => {
  // write into the right level for the scope (and variant) on screen
  const write = (key: string, value: Value | undefined) =>
    set((s) => {
      if (!s.canEdit) return {};
      const { scope, variant } = s;
      if (!canChange(key, !!variant)) return {};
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
      if (value === undefined || same(value, startsAs(d, scope, key))) delete o[key];
      else o[key] = value;
      return { overrides: { ...s.overrides, [scope]: o } };
    });

  const editCurrentTest = (fn: (t: Test) => Test) =>
    set((s) => {
      if (!s.canEdit) return {};
      const t = testFor(draftOf(s), s.scope);
      if (!t) return {};
      return { tests: s.tests.map((x) => (x.id === t.id ? fn(x) : x)) };
    });

  return {
    ...carried(start),
    published: clone(start),
    publishedAt: PUBLISHED_AT,
    publishedBy: 'Aaron Lensch',
    history: seedHistory(start),
    historyOpen: h.route === 'editor' || params.get('history') === 'draft' ? params.get('history') : null,
    route: h.route,
    scope: h.scope,
    panel: panelsFor(h.scope, params.get('v')).includes(edit) ? edit : defaultPanel(h.scope),
    variant: params.get('v'),
    openPlan: (params.get('plan') as PlanId) ?? null,
    openOffer: params.get('offer') ?? 'mm1',
    pv: {
      viewer: (['anon', 'new', 'saved', 'nocard', 'member'] as Viewer[]).find((v) => v === params.get('viewer')) ?? 'new',
      cur: (params.get('cur') as PlanId) ?? 'insider',
      device: (params.get('device') as Device) ?? 'mobile',
      theme: params.get('theme') === 'dark' ? 'dark' : 'light',
      step: Number(params.get('step') ?? 0),
      full: params.get('full') === '1',
      compare: params.get('compare') === '1',
      diff: params.get('diff'),
      back: null,
    },
    publishOpen: params.get('publish') === '1',
    testOpen: params.get('test') === '1',
    applyFrom: (initiator(params.get('apply') ?? '')?.id ?? null) as InitiatorId | null,
    toast: null,
    undo: null,
    canEdit: params.get('access') !== 'view',
    scheduled: [],
    when: defaultWhen(),

    ctx: null,
    help: fromHow(params.get('how'), (id) => !!topicById(id)),
    ...helpSlice(set, getS),

    go: (route, scope = 'default') => {
      location.hash = route === 'help' ? '/help' : route === 'overview' ? '/lifecycle/paywalls' : `/lifecycle/paywalls/${scope}`;
      window.scrollTo(0, 0);
      const s = getS();
      // whoever you picked stays on every page. Where only members go, everyone else shows as one who can still upgrade
      const { viewer, cur: had } = s.pv.back ?? s.pv;
      const cur = scope === 'manageMembershipOffer' && !isMember(viewer) && had === 'all_access' ? 'insider' : had;
      const panel = scope !== 'manageMembershipOffer' && s.route === 'editor' && panelsFor(scope).includes(s.panel) && s.panel !== 'offer' ? s.panel : defaultPanel(scope);
      set({ route, scope, panel, variant: null, openPlan: null, testOpen: false, applyFrom: null, historyOpen: null, pv: { ...s.pv, viewer, cur, step: 0, compare: false, full: false, diff: null, back: null } });
      // focus follows the place you're on
      if (route === 'editor') requestAnimationFrame(() => document.getElementById('page-title')?.focus({ preventScroll: true }));
    },
    setPanel: (panel) => set({ panel, openPlan: null }),
    setVariant: (variant) => set((s) => ({ variant, pv: { ...s.pv, ...s.pv.back, diff: null, back: null } })),
    setOpenPlan: (openPlan) => set({ openPlan }),
    setOpenOffer: (openOffer) => set({ openOffer }),
    // picking someone by hand is final
    setPv: (p) => set((s) => ({ pv: { ...s.pv, ...('viewer' in p || 'cur' in p ? { back: null } : {}), ...p } })),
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
      const word = s.variant ? 'change' : 'override';
      set({ undo, toast: `${keys.length} ${keys.length === 1 ? word : `${word}s`} reset.` });
    },
    resetIn: (scope, keys) =>
      set((s) => {
        if (!s.canEdit) return {};
        const o = { ...(s.overrides[scope] ?? {}) };
        keys.forEach((k) => delete o[k]);
        return { overrides: { ...s.overrides, [scope]: o }, undo: clone(draftOf(s)), toast: keys.length === 1 ? `${fieldLabel(keys[0])} on ${scopeName(scope)} is back to Default.` : `${keys.length} overrides reset.` };
      }),
    setApplyFrom: (applyFrom) => set({ applyFrom }),
    applyOverrides: (from, keys, to) =>
      set((s) => {
        if (!s.canEdit) return {};
        const d = draftOf(s);
        const overrides = { ...s.overrides };
        for (const t of to) {
          const o = { ...overrides[t] };
          for (const k of applyEffect(d, from, keys, t).changes) {
            const v = s.overrides[from][k];
            if (same(v, startsAs(d, t, k))) delete o[k];
            else o[k] = clone(v);
          }
          overrides[t] = o;
        }
        const what = keys.length === 1 ? fieldLabel(keys[0]) : `${keys.length} overrides`;
        return { overrides, undo: clone(d), toast: `${what} applied to ${to.length === 1 ? scopeName(to[0]) : `${to.length} initiators`}. Publish to make ${keys.length === 1 ? 'it' : 'them'} live.` };
      }),
    // puts a plan on the paywall. null = as it was here, plain = the regular one, or one of the saved plans
    putPlan: (id, from) => {
      const s = getS();
      if (!s.canEdit) return;
      const d = draftOf(s);
      const list = getPlans(d, s.scope, s.variant);
      const undo = clone(d);
      if (from === 'plain') changedKeys(d, s.scope, s.variant).filter((k) => k.startsWith(`plan.${id}.`)).forEach((k) => write(k, undefined));
      else if (from) for (const f of SAVED_FIELDS) if (usedOn(s.scope, `plan.${id}.${f}`)) write(`plan.${id}.${f}`, clone(from.values[f]));
      if (!list.includes(id)) write('plans.list', [...list, id]);
      const name = getStr(draftOf(getS()), s.scope, `plan.${id}.title`, s.variant);
      const old = getStr(d, s.scope, `plan.${id}.title`, s.variant);
      set({ undo, toast: !list.includes(id) || old === name ? `${name} is on this paywall.` : `${name} replaced ${old}.` });
    },
    // the same name and discount is the same saved plan, so it's updated instead of listed twice
    savePlan: (id) =>
      set((s) => {
        if (!s.canEdit) return {};
        const one = planNow(s, id);
        const twin = s.saved.find((x) => sameSaved(x, one));
        return {
          saved: twin ? s.saved.map((x) => (x === twin ? { ...one, id: twin.id } : x)) : [...s.saved, one],
          undo: { ...clone(draftOf(s)), saved: s.saved },
          toast: twin ? `${one.values.title} updated in your saved plans.` : `${one.values.title} saved. You can add it to any paywall.`,
        };
      }),
    editOffer: (id, patch) => set((s) => (!s.canEdit ? {} : { offers: s.offers.map((o) => (o.id === id ? { ...o, ...patch } : o)) })),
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

    createTest: (scope) =>
      set((s) => ({
        scope,
        route: 'editor',
        variant: 'b',
        testOpen: true,
        tests: [
          ...s.tests.filter((t) => !(t.scope === scope && t.status === 'ended')),
          {
            id: 't' + Date.now().toString(36),
            scope,
            name: 'New test',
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
      const letter = ['b', 'c', 'd'].find((x) => !t.variants.some((v) => v.id === x))!;
      editCurrentTest((x) => ({ ...x, variants: evenly([...x.variants, { id: letter, name: `Version ${letter.toUpperCase()}`, split: 0, values: {} }]) }));
      set({ variant: letter });
    },
    removeVariant: (vid) => {
      // its share goes back to the ones left, so the total stays at 100%
      editCurrentTest((x) => ({ ...x, variants: evenly(x.variants.filter((v) => v.id !== vid)) }));
      if (getS().variant === vid) set({ variant: null });
    },
    setSplit: (vid, n) => {
      const share = Math.max(0, Math.min(100, Math.round(n)));
      // with two versions, one is always what the other leaves
      editCurrentTest((x) => ({ ...x, variants: x.variants.map((v) => (v.id === vid ? { ...v, split: share } : x.variants.length === 2 ? { ...v, split: 100 - share } : v)) }));
    },
    evenSplit: () => editCurrentTest((x) => ({ ...x, variants: evenly(x.variants) })),
    endTest: (keep) => {
      const s = getS();
      const t = testFor(draftOf(s), s.scope);
      if (!t) return;
      // keeping a variant moves its changes onto the initiator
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
        if (!s.canEdit) return {};
        const count = changes(s).length;
        const at = nowStamp();
        const tests = s.tests.map((t) => (t.status === 'live' && !t.started ? { ...t, started: today() } : t));
        const d = { ...draftOf(s), tests };
        // the same as an older version: say so in the list
        const twin = s.history.slice(1).find((x) => !changes({ ...d, published: x.snap }).length);
        return {
          tests,
          published: clone(d),
          publishedAt: at,
          publishedBy: ME,
          history: [{ id: newId(), at, by: ME, note: twin && `Back to ${shortDate(twin.at)}`, snap: clone(d) }, ...s.history],
          publishOpen: false,
          when: defaultWhen(),
          toast: `Published ${count} ${count === 1 ? 'change' : 'changes'}. Live on the web in about a minute.`,
        };
      }),
    openHistory: (id) => set((s) => ({ historyOpen: id ?? s.history[1]?.id ?? 'draft', publishOpen: false })),
    closeHistory: () => set({ historyOpen: null }),
    // the old values come back as changes to publish. Nothing goes live here
    restore: (id, only) =>
      set((s) => {
        const x = s.history.find((y) => y.id === id);
        if (!x || !s.canEdit) return {};
        const d = draftOf(s);
        return {
          ...placeBack(d, x.snap, only),
          undo: clone(d),
          historyOpen: null,
          variant: null,
          openPlan: null,
          toast: `${scopeName(only)} is back to ${shortDate(x.at)}. Publish to make it live.`,
        };
      }),
    discard: () => set((s) => ({ ...clone(s.published), undo: clone(draftOf(s)), publishOpen: false, variant: null, toast: 'Changes discarded.' })),
    setCanEdit: (canEdit) => set({ canEdit, testOpen: false, applyFrom: null }),
    setWhen: (w) => set((s) => ({ when: { ...s.when, ...w } })),
    schedule: () =>
      set((s) => {
        if (!s.canEdit || whenError(s.when)) return {};
        const list = changes(s);
        const at = Date.parse(s.when.at);
        const until = s.when.until ? Date.parse(s.when.until) : null;
        const item: Scheduled = { id: 's' + Date.now().toString(36), at, until, by: ME, list, patch: patchBetween(s.published, draftOf(s)), running: false };
        return {
          // what's on screen goes back to what's live; the schedule holds the changes
          ...clone(s.published),
          scheduled: [...s.scheduled, item].sort((a, b) => a.at - b.at),
          when: defaultWhen(),
          variant: null,
          publishOpen: false,
          undo: { ...clone(draftOf(s)), scheduled: s.scheduled },
          toast: `${list.length} ${list.length === 1 ? 'change goes' : 'changes go'} live ${dayTime(at)}.`,
        };
      }),
    // the changes come back as unpublished, with the same dates
    editSchedule: (id) =>
      set((s) => {
        const x = s.scheduled.find((y) => y.id === id);
        if (!x || !s.canEdit) return {};
        return { ...applyPatch(draftOf(s), x.patch, 'to'), scheduled: s.scheduled.filter((y) => y.id !== id), when: { later: true, at: toField(x.at), until: x.until ? toField(x.until) : '' } };
      }),
    cancelSchedule: (id) =>
      set((s) => {
        const x = s.scheduled.find((y) => y.id === id);
        if (!x || !s.canEdit) return {};
        const scheduled = s.scheduled.filter((y) => y.id !== id);
        if (!x.running) return { scheduled, undo: { ...clone(draftOf(s)), scheduled: s.scheduled }, toast: 'Schedule canceled.' };
        // already live: ending it now brings the earlier values back
        const published = applyPatch(s.published, x.patch, 'from', 'to');
        return { ...applyPatch(draftOf(s), x.patch, 'from', 'to'), published, scheduled, history: [{ id: newId(), at: nowStamp(), by: ME, note: 'Schedule ended early', snap: clone(published) }, ...s.history], undo: null, toast: 'Ended. The earlier values are back.' };
      }),
    runSchedule: () =>
      set((s) => {
        const now = Date.now();
        const due = s.scheduled.filter((x) => (!x.running && x.at <= now) || (x.running && x.until && x.until <= now));
        if (!due.length) return {};
        let draft = draftOf(s);
        let published = s.published;
        let scheduled = s.scheduled;
        let history = s.history;
        for (const x of due) {
          const side = x.running ? 'from' : 'to';
          const was = x.running ? 'to' : 'from';
          published = applyPatch(published, x.patch, side, was);
          draft = applyPatch(draft, x.patch, side, was);
          scheduled = x.running || !x.until ? scheduled.filter((y) => y.id !== x.id) : scheduled.map((y) => (y.id === x.id ? { ...y, running: true } : y));
          history = [{ id: newId(), at: nowStamp(), by: x.by, note: x.running ? 'Schedule ended' : 'Scheduled', snap: clone(published) }, ...history];
        }
        return { ...draft, published, scheduled, history, publishedAt: nowStamp(), undo: null, toast: due[0].running ? 'A schedule ended. The earlier values are back.' : 'Scheduled changes are live.' };
      }),
    say: (toast) => set({ toast, undo: null }),
    undoLast: () => set((s) => (s.undo ? { ...clone(s.undo), undo: null, toast: null } : {})),
  };
});

// a schedule starts and ends on its own while the page is open
setInterval(() => useStore.getState().runSchedule(), 5000);

const follow = () => {
  const h = fromHash();
  const s = useStore.getState();
  if (h.route !== s.route || h.scope !== s.scope) useStore.setState({ ...h, panel: defaultPanel(h.scope), variant: null, openPlan: null, historyOpen: null });
};
window.addEventListener('hashchange', follow);
// going back between two addresses that differ in more than the hash only fires this one
window.addEventListener('popstate', follow);

const titleOf = (s: Pick<State, 'route' | 'scope'>) => (s.route === 'editor' ? `${scopeName(s.scope)} · ${HOME}` : `DW CMS – ${s.route === 'help' ? 'Help Library' : HOME}`);

// keep the URL shareable: every view can be opened straight from a link
useStore.subscribe((s) => {
  s.setCtx(ctxOf(s));
  document.title = titleOf(s);
  const q = new URLSearchParams();
  if (s.route === 'editor') {
    if (s.panel !== defaultPanel(s.scope)) q.set('edit', s.panel);
    if (s.variant) q.set('v', s.variant);
    if (s.openPlan) q.set('plan', s.openPlan);
    if (s.pv.viewer !== 'new') q.set('viewer', s.pv.viewer);
    if (isMember(s.pv.viewer)) q.set('cur', s.pv.cur);
    if (s.pv.step) q.set('step', String(s.pv.step));
    if (s.pv.full) q.set('full', '1');
    if (s.pv.compare) q.set('compare', '1');
    if (s.pv.diff) q.set('diff', s.pv.diff);
    if (s.testOpen) q.set('test', '1');
  }
  if (s.route === 'editor' || s.historyOpen) {
    if (s.pv.device !== 'mobile') q.set('device', s.pv.device);
    if (s.pv.theme === 'dark') q.set('theme', 'dark');
  }
  const how = s.route === 'help' ? null : howParam(s.help);
  if (how) q.set('how', how);
  if (s.applyFrom) q.set('apply', s.applyFrom);
  if (s.publishOpen) q.set('publish', '1');
  if (s.historyOpen) q.set('history', s.historyOpen);
  if (!s.canEdit) q.set('access', 'view');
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

// the draft without a component around it
export const currentDraft = (): Draft => draftOf(useStore.getState());

// ---------- saved plans ----------
// a plan the way it is on this paywall, ready to be saved
export const planNow = (s: Draft & { scope: Scope; variant: string | null }, base: PlanId): SavedPlan => ({
  id: newId(),
  base,
  values: clone(Object.fromEntries(SAVED_FIELDS.map((f) => [f, get(s, s.scope, `plan.${base}.${f}`, s.variant)]))),
});
const sameSaved = (a: SavedPlan, b: SavedPlan) => a.base === b.base && a.values.title === b.values.title && same(a.values.discount, b.values.discount);

// ---------- publishing ----------
// place = where to look at it. key = the setting, when it's one
export type Change = { scope: Scope | 'tests' | 'offers'; place: Scope; key?: string; where: string; label: string; before: string; after: string };

// what a badge color is called. Black and white are the same one: it turns with the theme
export const badgeColor = (x: BadgeStyle, dark = false) => ({ none: 'none', default: 'grey', red: 'red', inverse: dark ? 'white' : 'black' })[x];

export function show(v: Value | undefined, key?: string, dark = false): string {
  if (key === 'rollout.traffic') return `${v}%`;
  if (key === 'plans.preselect' && v === '') return 'The first plan';
  if (key?.endsWith('.discount') && v === null) return 'Full price';
  if (v === undefined) return 'Not set';
  if (v === null) return 'None';
  if (typeof v === 'boolean') return v ? 'On' : 'Off';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'string') {
    if (v === '') return 'Empty';
    const named: Record<string, string> = { ...LAYOUT_NAMES, whole: 'Whole dollars', charm: 'Charm (.99)', decimal: 'With cents (.00)' };
    return named[v] ?? (PLAN_IDS.includes(v) ? plan(v as PlanId).name : v);
  }
  if (Array.isArray(v)) return v.map((x) => (['card', 'apple', 'google'].includes(x) ? { card: 'Card', apple: 'Apple Pay', google: 'Google Pay' }[x as 'card'] : plan(x as PlanId)?.name ?? x)).join(', ') || 'None';
  if ('style' in v) return v.style === 'none' ? 'No badge' : `${v.text} (${badgeColor(v.style, dark)})`;
  if ('code' in v) return v.code ? `${v.code} · ${offerName(v)}` : 'No code';
  return JSON.stringify(v);
}

export function changes(s: Draft & { published: Draft }): Change[] {
  const out: Change[] = [];
  const p = s.published;
  for (const k of Object.keys(s.defaults)) if (!same(s.defaults[k], p.defaults[k])) out.push({ scope: 'default', place: 'default', key: k, where: 'Default', label: fieldLabel(k), before: show(p.defaults[k], k), after: show(s.defaults[k], k) });
  for (const sc of Object.keys(s.overrides)) {
    const a = s.overrides[sc] ?? {};
    const b = p.overrides[sc] ?? {};
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (same(a[k], b[k])) continue;
      out.push({
        scope: sc as Scope,
        place: sc as Scope,
        key: k,
        where: scopeName(sc as Scope),
        label: fieldLabel(k),
        before: k in b ? show(b[k], k) : `${show(startsAs(p, sc as Scope, k), k)} (Default)`,
        after: k in a ? show(a[k], k) : `${show(startsAs(s, sc as Scope, k), k)} (Default)`,
      });
    }
  }
  for (const t of s.tests) {
    const old = p.tests.find((x) => x.id === t.id);
    const where = `${scopeName(t.scope)} test`;
    if (!old) out.push({ scope: 'tests', place: t.scope, where, label: t.name, before: 'No test', after: t.status === 'live' ? 'Starts' : 'Draft' });
    else if (!same(old, t)) {
      if (old.status !== t.status) out.push({ scope: 'tests', place: t.scope, where, label: t.name, before: cap(old.status), after: t.status === 'ended' ? 'Ends' : t.status === 'live' ? 'Starts' : 'Draft' });
      if (!same(old.variants, t.variants)) out.push({ scope: 'tests', place: t.scope, where, label: 'Versions and split', before: old.variants.map((v) => `${v.name} ${v.split}%`).join(' · '), after: t.variants.map((v) => `${v.name} ${v.split}%`).join(' · ') });
    }
  }
  for (const t of p.tests) if (!s.tests.find((x) => x.id === t.id)) out.push({ scope: 'tests', place: t.scope, where: `${scopeName(t.scope)} test`, label: t.name, before: cap(t.status), after: 'Deleted' });
  for (const o of s.offers) {
    const old = p.offers.find((x) => x.id === o.id);
    if (!old) out.push({ scope: 'offers', place: 'manageMembershipOffer', where: 'Manage Membership', label: 'Offer card', before: 'None', after: o.headline || 'New card' });
    else if (!same(old, o)) out.push({ scope: 'offers', place: 'manageMembershipOffer', where: 'Manage Membership', label: `Offer card “${o.headline || old.headline}”`, before: 'Saved', after: 'Edited' });
  }
  for (const o of p.offers) if (!s.offers.find((x) => x.id === o.id)) out.push({ scope: 'offers', place: 'manageMembershipOffer', where: 'Manage Membership', label: `Offer card “${o.headline}”`, before: 'Saved', after: 'Deleted' });
  return out;
}
const PLAN_IDS = ['reader', 'insider', 'insider_plus', 'all_access', 'lifetime'];
const cap = (x: string) => x[0].toUpperCase() + x.slice(1);

// what looks different on one place between two versions, wherever the difference comes from
export function placeChanges(a: Draft, b: Draft, scope: Scope): Change[] {
  const plans = new Set([...getPlans(a, scope), ...getPlans(b, scope)]);
  const out: Change[] = ORDER.filter((k) => {
    const id = k.match(/^plan\.(\w+)\./)?.[1] as PlanId | undefined;
    if (scope === 'profile' && !profileAllows(k)) return false;
    return (!id || scope === 'default' || plans.has(id)) && usedOn(scope, k) && !same(get(a, scope, k), get(b, scope, k));
  }).map((k) => ({ scope, place: scope, key: k, where: scopeName(scope), label: fieldLabel(k), before: show(get(a, scope, k), k), after: show(get(b, scope, k), k) }));
  return [...out, ...changes({ ...b, published: a }).filter((c) => c.place === scope && (c.scope === 'tests' || c.scope === 'offers'))];
}
// the versions of one place, newest first. A publish that didn't touch it isn't one of them, so each keeps the date it first looked like that
export function versionsOf(history: Release[], scope: Scope): (Release & { ids: string[] })[] {
  const out: (Release & { ids: string[] })[] = [];
  for (const x of history) {
    const last = out[out.length - 1];
    if (last && !placeChanges(x.snap, last.snap, scope).length) out[out.length - 1] = { ...x, ids: [...last.ids, x.id] };
    else out.push({ ...x, ids: [x.id] });
  }
  return out;
}

export type Issue = { level: 'error' | 'warn'; scope: Scope; text: string; /** the setting to fix, and the version it's on */ key?: string; v?: string | null };
export function issues(d: Draft): Issue[] {
  const out: Issue[] = [];
  const scopes: Scope[] = ['default', ...INITIATORS.map((i) => i.id), 'profile'];
  for (const sc of scopes) {
    const t = sc === 'default' || sc === 'profile' ? undefined : testFor(d, sc);
    const vids: (string | null)[] = [null, ...(t ? t.variants.filter((v) => v.id !== 'a').map((v) => v.id) : [])];
    for (const v of vids) {
      const tag = v ? ` (${t!.variants.find((x) => x.id === v)!.name})` : '';
      const list = getPlans(d, sc, v);
      if (list.length === 0) out.push({ level: 'error', scope: sc, text: `${scopeName(sc)}${tag} shows no plans.` });
      if (sc === 'profile') continue;
      // a code is reported where it was typed
      const typed = v ? t!.variants.find((x) => x.id === v)!.values : sc === 'default' ? d.defaults : (d.overrides[sc] ?? {});
      for (const key of Object.keys(typed).filter((k) => k.endsWith('.discount') && usedOn(sc, k))) {
        const id = key.split('.')[1] as PlanId;
        const disc = typed[key] as Discount | null;
        const c = checkCode(disc, id);
        if (!disc || c === 'ok' || (sc !== 'default' && !list.includes(id))) continue;
        const text = {
          none: `${getStr(d, sc, `plan.${id}.title`, v)} has a discount with no code.`,
          missing: `“${disc.code}” isn’t a code in Recurly (${getStr(d, sc, `plan.${id}.title`, v)}).`,
          plan: `“${disc.code}” doesn’t apply to ${plan(id).name} in Recurly.`,
          upgrade: `“${disc.code}” is an upgrade offer. Those are set in Lifecycle Management.`,
        }[c ?? 'none'];
        out.push({ level: 'error', scope: sc, key, v, text: `${scopeName(sc)}${tag}: ${text}` });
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

// the tab title and the help for this screen, on first load
{
  const s0 = useStore.getState();
  document.title = titleOf(s0);
  s0.setCtx(ctxOf(s0));
}
