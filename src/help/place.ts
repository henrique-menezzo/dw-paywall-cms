import { HOME, INITIATORS, plan, scopeName, type PlanId, type Scope } from '../data';
import { openTab, tabNow } from '../focus';
import { changedKeys, panelsFor, useStore, type Panel } from '../store';
import type { Where } from './guides';
import { parse } from './router';

/**
 * A place in Paywalls & Checkout as a link, for the steps of a guide: the page, its tab, the open plan and the version.
 * "/lifecycle/paywalls/any" is whichever initiator is open, or Movie when none is.
 */
const LIST = '/lifecycle/paywalls';
const TAB_NAMES: Record<Panel, string> = { offer: 'Offer card', paywall: 'Paywall', plans: 'Plans', checkout: 'Checkout', success: 'Success' };

type Place = { scope: Scope | null; any: boolean; tab: Panel | null; plan: PlanId | null; v: string | null };
function read(to: string): Place {
  const r = parse('#' + to);
  const id = r.parts[2];
  const any = id === 'any';
  const s = useStore.getState();
  const here = s.route === 'editor' && s.scope !== 'profile' && s.scope !== 'manageMembershipOffer' ? s.scope : 'movie';
  return { scope: !id ? null : any ? here : (id as Scope), any, tab: r.q.get('tab') as Panel | null, plan: r.q.get('plan') as PlanId | null, v: r.q.get('v') };
}

export function placeNow(): string {
  const s = useStore.getState();
  if (s.route !== 'editor') return LIST;
  const q = new URLSearchParams();
  if (panelsFor(s.scope, s.variant).length > 1) q.set('tab', tabNow());
  if (s.openPlan) q.set('plan', s.openPlan);
  if (s.variant) q.set('v', s.variant);
  return `${LIST}/${s.scope}${q.size ? '?' + q : ''}`;
}

/**
 * The blue box with the overrides is only there once something was changed. The step goes to the initiator that has it,
 * the one on screen first. When nothing was changed yet, it points at the title, the first thing to try.
 */
export function whereNow(w: Where): Where {
  if (w.target !== 'overrides' && w.target !== 'apply') return w;
  const s = useStore.getState();
  const has = (id: Scope) => changedKeys(s, id).length > 0;
  const here = s.route === 'editor' && INITIATORS.some((i) => i.id === s.scope) ? s.scope : null;
  const at = here && has(here) ? here : INITIATORS.find((i) => has(i.id))?.id;
  if (at) return { to: `${LIST}/${at}`, target: w.target };
  return { to: `${LIST}/${here && here !== 'manageMembershipOffer' ? here : 'movie'}?tab=paywall`, target: 'paywall.title' };
}

/** Some things only show up after another one is filled in. Until then, the step points at that one. */
export function insteadOf(target: string): string | undefined {
  if (target === 'save-plan') return `plan.${useStore.getState().openPlan}.title`;
  if (target.endsWith('.discountBadge')) return target.replace('Badge', '');
  return undefined;
}

export function isHere(to: string): boolean {
  const s = useStore.getState();
  const p = read(to);
  if (!p.scope) return s.route === 'overview';
  return s.route === 'editor' && s.scope === p.scope && (!p.tab || (p.tab === tabNow() && p.plan === s.openPlan)) && (!p.v || p.v === s.variant);
}

export function openPlace(to: string) {
  const p = read(to);
  const s = useStore.getState();
  if (!p.scope) return s.route === 'overview' ? undefined : s.go('overview');
  if (s.route !== 'editor' || s.scope !== p.scope) s.go('editor', p.scope);
  if (p.v && useStore.getState().variant !== p.v) s.setVariant(p.v);
  if (p.tab) openTab(p.tab);
  if (p.tab || p.plan) s.setOpenPlan(p.plan);
}

/** "Paywalls & Checkout", "Movie · Checkout tab", "Any initiator · Annual plan". */
export function placeLabel(to: string): string {
  const p = read(to);
  if (!p.scope) return HOME;
  const where = p.plan ? `${plan(p.plan).name} plan` : p.tab ? `${TAB_NAMES[p.tab]} tab` : null;
  return [p.any ? 'Any initiator' : p.scope === 'default' ? 'Default settings' : scopeName(p.scope), where].filter(Boolean).join(' · ');
}

/** Every page ⌘K can jump to. */
export const PLACES: { to: string; name: string; sub: string }[] = [
  { to: LIST, name: HOME, sub: 'Every initiator' },
  { to: `${LIST}/default`, name: 'Default settings', sub: HOME },
  ...INITIATORS.map((i) => ({ to: `${LIST}/${i.id}`, name: i.name, sub: 'Initiator' })),
  { to: `${LIST}/profile`, name: 'Profile', sub: 'Plans on Manage Membership' },
];
