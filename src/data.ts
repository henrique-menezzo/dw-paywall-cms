// Everything here comes from the two Firebase configs in prod (Native Checkout + Paywall Drawer, doc "Prod Configs")
// and from GROW-1626 for the real prices. The CMS stores one flat map of defaults and, per initiator, only the
// keys it changes. Whatever an initiator doesn't change comes from what it starts with (OWN) or from the default.

// The four phases it ships in, one link each. V1 is the paywall, from the Paywall Drawer config. V2 tests it.
// V3 brings in the Native Checkout config: checkout, success and the offer card. V4 tests those too.
export type Edition = 1 | 2 | 3 | 4;
export const EDITION = Number(document.documentElement.dataset.edition ?? 1) as Edition;
export const EDITIONS: { n: Edition; what: string }[] = [
  { n: 1, what: 'Paywalls' },
  { n: 2, what: 'A/B tests on paywalls' },
  { n: 3, what: 'Checkout and success' },
  { n: 4, what: 'A/B tests on checkout' },
];
export const AB = EDITION >= 2;
export const CHECKOUT = EDITION >= 3;
export const AB_CHECKOUT = EDITION >= 4;
// how a price is written (.99), so different ones can be tested. What it costs comes from Lifecycle Management
export const PRICES = EDITION >= 2;
// the settings the Native Checkout config holds, even the ones that show on the paywall
const fromCheckout = (k: string) => /^(checkout|upgrade)\./.test(k) || k.endsWith('.discountBadge');
/** Whether this phase has a setting, on the initiator itself or on a version of its test. */
export const canChange = (k: string, inTest = false, n: Edition = EDITION) => n >= (fromCheckout(k) ? (inTest ? 4 : 3) : /^plan\.\w+\.display$/.test(k) ? 2 : 1);

export type PlanId = 'reader' | 'insider' | 'insider_plus' | 'all_access' | 'lifetime';
export type Cadence = 'year' | 'month' | 'once';

export type Plan = {
  id: PlanId;
  checkoutId: string; // what checkout gets; fixed
  rank: number; // higher = more access. Members only see plans above theirs
  cadence: Cadence;
  price: number; // price in code, the real billed amount per cadence
  name: string; // how the CMS refers to the plan (the default display title can change, this doesn't)
};

export const PLANS: Plan[] = [
  { id: 'reader', checkoutId: 'reader', rank: 0, cadence: 'year', price: 36, name: 'Articles' },
  { id: 'insider', checkoutId: 'insider', rank: 1, cadence: 'month', price: 14.99, name: 'Monthly' },
  { id: 'insider_plus', checkoutId: 'insider-plus', rank: 2, cadence: 'year', price: 149, name: 'Annual' },
  { id: 'all_access', checkoutId: 'all-access', rank: 3, cadence: 'year', price: 249, name: 'All Access' },
  { id: 'lifetime', checkoutId: 'lifetime', rank: 4, cadence: 'once', price: 2000, name: 'Lifetime' },
];
export const plan = (id: PlanId) => PLANS.find((p) => p.id === id)!;
// plans a member can be on today (Lifetime has nothing above it)
export const MEMBER_PLANS: PlanId[] = ['reader', 'insider', 'insider_plus', 'all_access'];

export type BadgeStyle = 'none' | 'default' | 'red' | 'inverse';
export type Badge = { style: BadgeStyle; text: string };
// what someone without a subscription gets off a plan: a % off, or a set price for the first months (then = what the card says it costs after)
export type Intro = { price: number; months: number; then: number };
export type Discount = { code: string; pct: number; intro?: Intro };
export const hasOffer = (x: Discount | null | undefined): x is Discount => !!x && (x.pct > 0 || !!x.intro);
export const offerName = (x: { pct: number; intro?: Intro }) => (x.intro ? `${x.intro.months} months for $${x.intro.price}` : `${x.pct}% off`);
export type Display = 'whole' | 'charm' | 'decimal';
export type Method = 'card' | 'apple' | 'google';
export type Value = string | number | boolean | string[] | Badge | Discount | null;
export type Values = Record<string, Value>;

// ---------- Lifecycle Management ----------
// What a plan costs and what a member pays to move up are managed there, the same for every initiator.
// This CMS only reads them. The discount set here is for people without a subscription, and never changes an upgrade.
export type UpgradeOffer = { from: PlanId[]; to: PlanId; code: string; pct: number };
export const UPGRADE_OFFERS: UpgradeOffer[] = [{ from: ['reader', 'insider', 'insider_plus'], to: 'all_access', code: 'all_access_upgrade_50_offer', pct: 50 }];
export const offerFor = (to: PlanId, from?: PlanId) => UPGRADE_OFFERS.find((o) => o.to === to && (!from || o.from.includes(from)));

// ---------- initiators ----------
export type InitiatorId =
  | 'episode'
  | 'episode_all_access'
  | 'video'
  | 'movie'
  | 'movieTickets'
  | 'article'
  | 'article_cta'
  | 'mailbag'
  | 'homepage'
  | 'upgradeButton'
  | 'signUpButton'
  | 'referralUpgrade'
  | 'manageMembershipOffer';
export type Scope = 'default' | 'profile' | InitiatorId;

export type Behind = 'video' | 'article' | 'home' | 'movie' | 'show' | 'account';
export type Initiator = { id: InitiatorId; name: string; where: string; group: 'content' | 'account'; behind: Behind };

export const INITIATORS: Initiator[] = [
  { id: 'episode', name: 'Episode', where: 'Someone opens a members-only episode.', group: 'content', behind: 'video' },
  { id: 'episode_all_access', name: 'All Access episode', where: 'Someone opens an episode only All Access members can watch.', group: 'content', behind: 'video' },
  { id: 'video', name: 'Video', where: 'Someone opens a members-only video.', group: 'content', behind: 'video' },
  { id: 'movie', name: 'Movie', where: 'Someone presses play on a members-only movie.', group: 'content', behind: 'movie' },
  { id: 'movieTickets', name: 'Movie tickets', where: 'Someone goes to get free movie tickets.', group: 'content', behind: 'movie' },
  { id: 'article', name: 'Article', where: 'Someone hits the limit on a members-only article.', group: 'content', behind: 'article' },
  { id: 'article_cta', name: 'Article button', where: 'Someone taps the subscribe button inside an article.', group: 'content', behind: 'article' },
  { id: 'mailbag', name: 'Mailbag', where: 'Someone tries to send a Mailbag question.', group: 'content', behind: 'show' },
  { id: 'homepage', name: 'Homepage', where: 'Someone subscribes from the homepage.', group: 'content', behind: 'home' },
  { id: 'upgradeButton', name: 'Upgrade button', where: 'A member taps Upgrade in the header or menu.', group: 'account', behind: 'home' },
  { id: 'signUpButton', name: 'Sign up button', where: 'Someone taps Sign Up in the header.', group: 'account', behind: 'home' },
  { id: 'referralUpgrade', name: 'Referral upgrade', where: 'Someone comes in from a member’s referral link.', group: 'account', behind: 'home' },
  { id: 'manageMembershipOffer', name: 'Manage Membership offer', where: 'A member taps the offer card on Manage Membership.', group: 'account', behind: 'account' },
];
export const initiator = (id: string) => INITIATORS.find((i) => i.id === id);
export const scopeName = (s: Scope) => (s === 'default' ? 'Default' : s === 'profile' ? 'Profile' : initiator(s)!.name);

// ---------- where it sits in the CMS ----------
export const HOME = CHECKOUT ? 'Paywalls & Checkout' : 'Paywalls';

// ---------- settings ----------
// One flat key per setting. Plan settings are plan.<id>.<field>.
export type Section = 'rollout' | 'paywall' | 'plans' | 'checkout' | 'success';
// modal = native checkout in a pop-up. drawer = native checkout off, the old paywall that comes up from the bottom
// split = the drawer articles use today: text on the left, plans on the right
export type Layout = 'modal' | 'drawer' | 'split';
export const LAYOUT_NAMES: Record<Layout, string> = { modal: 'Pop-up', drawer: 'Drawer', split: 'Split drawer' };
export type FieldDef = { label: string; section: Section; help?: string };

export const FIELDS: Record<string, FieldDef> = {
  'paywall.layout': { label: 'What people see', section: 'rollout' },
  'rollout.traffic': { label: 'Pop-up shown to', section: 'rollout' },
  'paywall.title': { label: 'Title', section: 'paywall' },
  'paywall.upgradeTitle': { label: 'Title for members', section: 'paywall' },
  'paywall.subtitle': { label: 'Small line', section: 'paywall' },
  'paywall.cta': { label: 'Button', section: 'paywall', help: 'A plan with its own button label uses that one when it’s selected.' },
  'plans.list': { label: 'Plans shown', section: 'plans' },
  'plans.preselect': { label: 'Pre-selected plan', section: 'plans' },
  'checkout.dismiss': { label: 'Close link for members', section: 'checkout', help: 'Members who don’t want to upgrade.' },
  'checkout.freeMember': { label: 'Close link', section: 'checkout', help: 'People without a paid plan.' },
  'checkout.express': { label: 'Apple Pay and Google Pay heading', section: 'checkout' },
  'checkout.success': { label: 'Message after subscribing', section: 'success' },
  'checkout.methods': { label: 'Payment methods', section: 'checkout' },
  'upgrade.offer': { label: 'Upsell', section: 'success' },
  'upgrade.offerHeading': { label: 'Upsell heading', section: 'success' },
  'upgrade.offerLabel': { label: 'Upsell plan label', section: 'success' },
  'upgrade.offerCta': { label: 'Upsell button', section: 'success' },
  'upgrade.cta': { label: 'Upgrade button', section: 'checkout' },
  'upgrade.upgrading': { label: 'While upgrading', section: 'checkout' },
  'upgrade.success': { label: 'Message after upgrading', section: 'success' },
  'upgrade.credit': { label: 'Credit line', section: 'checkout' },
  'upgrade.dueToday': { label: 'Due today line', section: 'checkout' },
};
export const PLAN_FIELDS: Record<string, string> = {
  title: 'title',
  desc: 'description',
  cta: 'button',
  badge: 'badge',
  discount: 'discount',
  discountBadge: 'discount badge',
  display: 'price display',
};
export function fieldLabel(key: string): string {
  if (key.startsWith('plan.')) {
    const [, id, f] = key.split('.');
    return `${plan(id as PlanId).name} ${PLAN_FIELDS[f]}`;
  }
  return FIELDS[key]?.label ?? key;
}
export function fieldSection(key: string): Section {
  return key.startsWith('plan.') ? 'plans' : FIELDS[key].section;
}
export const SECTION_NAMES: Record<Section, string> = {
  rollout: 'Who gets it',
  paywall: 'Paywall',
  plans: 'Plans',
  checkout: 'Checkout',
  success: 'Success',
};
// Profile only has the list of plans
export const profileAllows = (key: string) => key === 'plans.list';

const pk = (id: PlanId, f: string) => `plan.${id}.${f}`;
function planDefaults(id: PlanId, v: { title: string; desc: string; cta?: string; badge?: Badge }): Values {
  return {
    [pk(id, 'title')]: v.title,
    [pk(id, 'desc')]: v.desc,
    [pk(id, 'cta')]: v.cta ?? '',
    [pk(id, 'badge')]: v.badge ?? { style: 'none', text: '' },
    [pk(id, 'discount')]: null,
    [pk(id, 'discountBadge')]: false,
    [pk(id, 'display')]: 'whole',
  };
}

export const DEFAULTS: Values = {
  'paywall.layout': 'modal',
  'rollout.traffic': 100,
  'paywall.title': 'Choose Your Plan',
  // what the site shows members when nothing else is set
  'paywall.upgradeTitle': 'Upgrade to All Access and watch exclusive content.',
  'paywall.subtitle': 'Cancel anytime.',
  'paywall.cta': 'CONTINUE TO PAYMENT',
  'plans.list': ['insider', 'insider_plus', 'all_access'],
  'plans.preselect': '',
  ...planDefaults('reader', { title: 'Articles', desc: 'All articles. No premium video access.', cta: 'START YOUR TRIAL', badge: { style: 'default', text: '7-DAY TRIAL' } }),
  ...planDefaults('insider', { title: 'Monthly', desc: 'All articles, films, shows & documentaries.' }),
  ...planDefaults('insider_plus', { title: 'Annual', desc: 'All articles, films, shows & documentaries.', badge: { style: 'red', text: 'MOST POPULAR' } }),
  ...planDefaults('all_access', { title: 'All Access', desc: 'Full content library, plus private Q&As with hosts.', cta: 'CONTINUE TO PAYMENT' }),
  ...planDefaults('lifetime', { title: 'Lifetime Membership', desc: 'Enjoy lifetime access to every All Access benefit, with no renewal fees.', cta: 'JOIN FOR LIFE' }),
  'checkout.dismiss': 'Maybe Later',
  'checkout.freeMember': 'Continue as a free member',
  'checkout.express': 'Express Checkout',
  'checkout.success': 'Welcome to The Daily Wire',
  'checkout.methods': ['card', 'apple', 'google'],
  'upgrade.offer': true,
  'upgrade.offerHeading': 'Last chance: Upgrade for {discount}',
  'upgrade.offerLabel': '{plan} Special Offer',
  'upgrade.offerCta': 'Upgrade Now',
  'upgrade.cta': 'Confirm Upgrade',
  'upgrade.upgrading': 'Upgrading...',
  'upgrade.success': 'Upgrade Successful',
  'upgrade.credit': 'Your {currentPlan} Credit',
  'upgrade.dueToday': 'Due Today',
};

// What an initiator comes with, from the prod config: its own text and plans. It's that initiator's default, so nothing
// here counts as an override, and Reset goes back to it. Sales and one-off changes don't belong here: people make those in the CMS.
const ARTICLE_PLANS: Values = {
  'plans.list': ['reader', 'insider_plus', 'all_access'],
  'plan.insider_plus.title': 'Articles + Video',
  'plan.all_access.title': 'Full Access',
};
export const OWN: Partial<Record<Scope, Values>> = {
  // in the sample test Episode still opens the drawer, and the pop-up is what's being tried against it
  episode: { 'checkout.dismiss': 'Continue to Watch', ...(AB ? { 'paywall.layout': 'drawer' } : {}) },
  episode_all_access: {
    'plans.list': ['all_access'],
    'paywall.title': 'Get unlimited access to everything Daily Wire',
  },
  movie: { 'checkout.dismiss': 'Continue to Watch' },
  movieTickets: {
    'checkout.dismiss': 'Continue to Tickets',
    'plans.preselect': 'all_access',
    'paywall.title': 'Get Full Access + 1 Free Movie Ticket',
    'paywall.upgradeTitle': 'Get Full Access + 1 Free Movie Ticket',
  },
  article: { 'paywall.layout': 'split', 'checkout.dismiss': 'Continue to Read', ...ARTICLE_PLANS },
  article_cta: { 'plans.preselect': 'insider_plus', ...ARTICLE_PLANS },
  mailbag: {
    'plans.list': ['all_access'],
    'plans.preselect': 'all_access',
    'paywall.title': 'Subscribe to Send a Mailbag Question',
    'paywall.upgradeTitle': 'Upgrade to All Access to Send a Mailbag Question',
  },
  // what its offer card promises
  manageMembershipOffer: {
    'plans.list': ['all_access'],
    'paywall.upgradeTitle': 'Save $124.50. Get Everything.',
    'plan.all_access.discountBadge': true,
  },
};

// ---------- saved plans ----------
// A plan with its text, badge and discount, kept to use again on any paywall. It's a copy: changing one never changes a paywall that used it.
export const SAVED_FIELDS = Object.keys(PLAN_FIELDS).filter((f) => canChange(`plan.any.${f}`));
export type SavedPlan = { id: string; base: PlanId; values: Values };
const savedPlan = (id: string, base: PlanId, own: Values): SavedPlan => ({
  id,
  base,
  values: Object.fromEntries(SAVED_FIELDS.map((f) => [f, own[f] ?? DEFAULTS[pk(base, f)]])),
});
// the special plans already running today
export const SEED_SAVED: SavedPlan[] = [
  savedPlan('sp1', 'insider_plus', {
    title: 'America 250 Plan',
    badge: { style: 'red', text: '3 MONTHS FOR $17.76' },
    discount: { code: 'america250', pct: 0, intro: { price: 17.76, months: 3, then: 149.99 } },
  }),
  savedPlan('sp2', 'all_access', { badge: { style: 'inverse', text: '40% OFF ANNUAL' }, discount: { code: 'christmas40', pct: 40 } }),
  savedPlan('sp3', 'insider_plus', { title: 'Articles + Video' }),
];

// ---------- Manage Membership offer cards ----------
export type OfferCard = {
  id: string;
  on: boolean;
  sourcePlans: PlanId[];
  targetPlan: PlanId;
  image: string;
  alt: string;
  badge: { show: boolean; text: string; style: Exclude<BadgeStyle, 'none'> };
  headline: string;
  details: string;
  cta: string;
  discountBadge: boolean;
};
export const SEED_OFFERS: OfferCard[] = [
  {
    id: 'mm1',
    on: true,
    sourcePlans: ['reader', 'insider', 'insider_plus'],
    targetPlan: 'all_access',
    image: 'img/mm-offer.jpg',
    alt: 'Save $124.50. Get Everything',
    badge: { show: true, text: 'EXCLUSIVE FIRST-YEAR OFFER', style: 'inverse' },
    headline: 'Save $124.50. Get Everything.',
    details: 'Upgrade to All Access for more of the hosts you love and none of the ads. $124.50 for your first year (normally $249).',
    cta: 'Upgrade Now',
    discountBadge: true,
  },
];

// ---------- A/B tests ----------
export type Variant = { id: string; name: string; split: number; values: Values };
// a test is about one initiator. A version can change anything on its paywall, and with V4 the whole flow
export type Test = { id: string; scope: InitiatorId; name: string; status: 'draft' | 'live' | 'ended'; started?: string; variants: Variant[] };
export const SEED_TESTS: Test[] = [
  {
    id: 't1',
    scope: 'episode',
    name: AB_CHECKOUT ? 'Old flow vs new flow' : 'Old paywall vs new paywall',
    status: 'live',
    started: 'Dec 1, 2026',
    variants: [
      { id: 'a', name: AB_CHECKOUT ? 'Old flow' : 'Old paywall', split: 34, values: {} },
      { id: 'b', name: AB_CHECKOUT ? 'New flow 1' : 'New paywall 1', split: 33, values: { 'paywall.layout': 'modal' } },
      {
        id: 'c',
        name: AB_CHECKOUT ? 'New flow 2' : 'New paywall 2',
        split: 33,
        values: {
          'paywall.layout': 'modal',
          'plan.insider.display': 'charm',
          'plan.insider_plus.display': 'charm',
          'plan.all_access.display': 'charm',
          ...(AB_CHECKOUT ? { 'checkout.express': 'Pay in one tap', 'upgrade.offerHeading': 'Get {plan} today for {discount}' } : {}),
        },
      },
    ],
  },
];

// ---------- Recurly (simulated lookup) ----------
export const RECURLY: Record<string, { pct: number; intro?: Intro; plans: PlanId[] }> = {
  america250: { pct: 0, intro: { price: 17.76, months: 3, then: 149.99 }, plans: ['insider_plus'] },
  christmas40: { pct: 40, plans: ['insider_plus', 'all_access'] },
  bf: { pct: 52, plans: ['insider_plus', 'all_access'] },
  spring30: { pct: 30, plans: ['insider', 'insider_plus', 'all_access'] },
  readers20: { pct: 20, plans: ['reader'] },
};
// the % always comes from Recurly; people only type the code
export const discountFor = (code: string): Discount => {
  const r = RECURLY[code.trim()];
  return { code, pct: r?.pct ?? 0, ...(r?.intro && { intro: r.intro }) };
};
// upgrade = a code for members moving up, which is set in Lifecycle Management
export type CodeCheck = 'ok' | 'plan' | 'upgrade' | 'missing';
export function checkCode(d: Discount | null, id: PlanId): CodeCheck | null {
  const code = d?.code.trim();
  if (!code) return null;
  if (UPGRADE_OFFERS.some((o) => o.code === code)) return 'upgrade';
  const r = RECURLY[code];
  return !r ? 'missing' : r.plans.includes(id) ? 'ok' : 'plan';
}

export const PUBLISHED_AT = 'Dec 3, 2026 at 2:14 PM';
export const ME = 'Henrique Menezzo';
