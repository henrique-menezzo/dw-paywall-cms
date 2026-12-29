// Everything here comes from the two Firebase configs in prod (Native Checkout + Paywall Drawer, doc "Prod Configs")
// and from GROW-1626 for the real prices. The CMS stores one flat map of defaults and, per initiator, only the
// keys it changes. Whatever an initiator doesn't change, it takes from the default.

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
// a % off, or a set price for the first months (then = what the card says it costs after)
export type Intro = { price: number; months: number; then: number };
export type Discount = { code: string; pct: number; intro?: Intro } | null;
export const hasOffer = (x: Discount): x is NonNullable<Discount> => !!x && (x.pct > 0 || !!x.intro);
export const offerName = (x: { pct: number; intro?: Intro }) => (x.intro ? `${x.intro.months} months for $${x.intro.price}` : `${x.pct}% off`);
export type Display = 'whole' | 'charm' | 'decimal';
export type Method = 'card' | 'apple' | 'google';
export type Value = string | number | boolean | string[] | Badge | Discount | null;
export type Values = Record<string, Value>;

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
export const HOME = 'Paywalls & Checkout';
export const LIFECYCLE: { title: string; desc: string; live?: boolean }[] = [
  { title: 'Dynamic Benefits', desc: 'Manage paywall plan cards and benefits by platform.' },
  { title: 'Lifecycle Management', desc: 'Manage lifecycle renewal and reactivation offers.' },
  { title: 'Promo Items', desc: 'Manage promo items for promotion carousels.' },
  { title: 'Newsletters', desc: 'Configure newsletters and send campaigns.' },
  { title: 'Membership CTAs', desc: 'Manage the in-article membership CTA campaigns editors place in WordPress articles.' },
  { title: 'Notification Preferences', desc: 'Edit the sections, hosts and toggles on the email and push preference centers.' },
  { title: HOME, desc: 'Manage the paywalls, plans, discounts and checkout people see on the web.', live: true },
];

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
  actual: 'actual price',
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
// Profile only has plans and discounts
export const profileAllows = (key: string) => key === 'plans.list' || /^plan\.\w+\.(discount|discountBadge)$/.test(key);

const pk = (id: PlanId, f: string) => `plan.${id}.${f}`;
function planDefaults(id: PlanId, v: { title: string; desc: string; cta?: string; badge?: Badge; discount?: Discount }): Values {
  return {
    [pk(id, 'title')]: v.title,
    [pk(id, 'desc')]: v.desc,
    [pk(id, 'cta')]: v.cta ?? '',
    [pk(id, 'badge')]: v.badge ?? { style: 'none', text: '' },
    [pk(id, 'discount')]: v.discount ?? null,
    [pk(id, 'discountBadge')]: false,
    [pk(id, 'display')]: 'whole',
    [pk(id, 'actual')]: null,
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

// What prod changes per initiator. Values equal to the default count as inherited (e.g. every
// "includePlans" that is just Monthly, Annual, All Access).
export const SEED_OVERRIDES: Partial<Record<Scope, Values>> = {
  episode: { 'checkout.dismiss': 'Continue to Watch' },
  episode_all_access: {
    'plans.list': ['all_access'],
    'paywall.title': 'Get unlimited access to everything Daily Wire',
  },
  // what dailywire.com shows on a movie today (Dec 28, 2026)
  movie: {
    'checkout.dismiss': 'Continue to Watch',
    'paywall.title': 'Your Membership, Your Deal',
    'plans.list': ['insider_plus', 'all_access'],
    'plan.insider_plus.title': 'America 250 Plan',
    'plan.insider_plus.badge': { style: 'red', text: '3 MONTHS FOR $17.76' },
    'plan.insider_plus.discount': { code: 'america250', pct: 0, intro: { price: 17.76, months: 3, then: 149.99 } },
    'plan.all_access.badge': { style: 'inverse', text: '40% OFF ANNUAL' },
    'plan.all_access.discount': { code: 'christmas40', pct: 40 },
  },
  movieTickets: {
    'checkout.dismiss': 'Continue to Tickets',
    'plans.preselect': 'all_access',
    'paywall.title': 'Get Full Access + 1 Free Movie Ticket',
    'paywall.upgradeTitle': 'Get Full Access + 1 Free Movie Ticket',
    'plan.insider_plus.badge': { style: 'inverse', text: 'MOST POPULAR' },
  },
  article: {
    'paywall.layout': 'split',
    'checkout.dismiss': 'Continue to Read',
    'plans.list': ['reader', 'insider_plus', 'all_access'],
    'paywall.title': 'Get 50% off plans with video',
    'plan.insider_plus.title': 'Articles + Video',
    'plan.all_access.title': 'Full Access',
    // the title promises 50% off, so the discount lives here now that Default has none
    'plan.insider_plus.discount': { code: 'bf', pct: 52 },
    'plan.all_access.discount': { code: 'bf', pct: 52 },
  },
  article_cta: {
    'plans.list': ['reader', 'insider_plus', 'all_access'],
    'plans.preselect': 'insider_plus',
    'plan.insider_plus.title': 'Articles + Video',
    'plan.all_access.title': 'Full Access',
  },
  mailbag: {
    'plans.list': ['all_access'],
    'plans.preselect': 'all_access',
    'paywall.title': 'Subscribe to Send a Mailbag Question',
    'paywall.upgradeTitle': 'Upgrade to All Access to Send a Mailbag Question',
  },
  homepage: { 'paywall.layout': 'drawer' },
  manageMembershipOffer: {
    'plans.list': ['all_access'],
    'paywall.upgradeTitle': 'Save $124.50. Get Everything.',
    'plan.all_access.discount': { code: 'all_access_upgrade_50_offer', pct: 50 },
    'plan.all_access.discountBadge': true,
  },
};

// ---------- saved plans ----------
// A plan with its text, badge and price, kept to use again on any paywall. It's a copy: changing one never changes a paywall that used it.
export const SAVED_FIELDS = Object.keys(PLAN_FIELDS);
export type SavedPlan = { id: string; base: PlanId; values: Values };
const savedFrom = (id: string, scope: Scope, base: PlanId): SavedPlan => ({
  id,
  base,
  values: Object.fromEntries(SAVED_FIELDS.map((f) => [f, SEED_OVERRIDES[scope]?.[pk(base, f)] ?? DEFAULTS[pk(base, f)]])),
});
// the special plans already running today
export const SEED_SAVED: SavedPlan[] = [savedFrom('sp1', 'movie', 'insider_plus'), savedFrom('sp2', 'movie', 'all_access'), savedFrom('sp3', 'article', 'insider_plus')];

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
// a test covers the whole flow of one initiator: a version can change anything in it
export type Test = { id: string; scope: InitiatorId; name: string; status: 'draft' | 'live' | 'ended'; started?: string; variants: Variant[] };
export const SEED_TESTS: Test[] = [
  {
    id: 't1',
    scope: 'episode',
    name: 'Old flow vs new flow',
    status: 'live',
    started: 'Dec 1, 2026',
    variants: [
      { id: 'a', name: 'Old flow', split: 34, values: {} },
      { id: 'b', name: 'New flow 1', split: 33, values: { 'paywall.layout': 'modal' } },
      {
        id: 'c',
        name: 'New flow 2',
        split: 33,
        values: {
          'paywall.layout': 'modal',
          'plan.insider.display': 'charm',
          'plan.insider_plus.display': 'charm',
          'plan.all_access.display': 'charm',
          'checkout.express': 'Pay in one tap',
          'upgrade.offerHeading': 'Get {plan} today for {discount}',
        },
      },
    ],
  },
];
// in the sample test Episode still opens the drawer, and the pop-up is what's being tried against it
export const SEED_TEST_OVERRIDES: Partial<Record<Scope, Values>> = { episode: { 'paywall.layout': 'drawer' } };

// V1 (the root link) edits and publishes. V2 (/v2/) adds the A/B tests.
export const AB = document.documentElement.dataset.edition === '2';

// ---------- Recurly (simulated lookup) ----------
export const RECURLY: Record<string, { pct: number; intro?: Intro; plans: PlanId[] }> = {
  america250: { pct: 0, intro: { price: 17.76, months: 3, then: 149.99 }, plans: ['insider_plus'] },
  christmas40: { pct: 40, plans: ['insider_plus', 'all_access'] },
  bf: { pct: 52, plans: ['insider_plus', 'all_access'] },
  all_access_upgrade_50_offer: { pct: 50, plans: ['all_access'] },
  spring30: { pct: 30, plans: ['insider', 'insider_plus', 'all_access'] },
  readers20: { pct: 20, plans: ['reader'] },
};
// the % always comes from Recurly; people only type the code
export const discountFor = (code: string): Discount => {
  const r = RECURLY[code.trim()];
  return { code, pct: r?.pct ?? 0, ...(r?.intro && { intro: r.intro }) };
};
export type CodeCheck = { state: 'ok' | 'plan' | 'missing'; pct?: number };
export function checkCode(d: Discount, id: PlanId): CodeCheck | null {
  if (!d || !d.code.trim()) return null;
  const r = RECURLY[d.code.trim()];
  if (!r) return { state: 'missing' };
  if (!r.plans.includes(id)) return { state: 'plan', pct: r.pct };
  return { state: 'ok', pct: r.pct };
}

export const PUBLISHED_AT = 'Dec 18, 2026 at 9:00 AM';
export const ME = 'Henrique Menezzo';
