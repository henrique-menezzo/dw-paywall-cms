import { PageBar } from './Shell';
import { GROUP } from '../menu';
import { HOME, checkCode, hasOffer, offerName, type Discount, type PlanId, type Scope } from '../data';
import { get, getPlans, getStr, useStore, type Draft } from '../store';

export function Crumbs({ here }: { here?: string }) {
  const go = useStore((s) => s.go);
  return <PageBar crumbs={here ? [{ label: GROUP }, { label: HOME, to: '/lifecycle/paywalls', go: () => go('overview') }, { label: here }] : [{ label: GROUP }, { label: HOME }]} />;
}

// the discounts on a scope, one entry per code and %
export function liveDiscounts(d: Draft, scope: Scope, v: string | null = null) {
  const out = new Map<string, { code: string; name: string; plans: string[]; bad: boolean }>();
  for (const id of getPlans(d, scope, v) as PlanId[]) {
    const disc = get(d, scope, `plan.${id}.discount`, v) as Discount;
    if (!hasOffer(disc)) continue;
    const name = offerName(disc);
    const key = `${disc.code}·${name}`;
    const c = checkCode(disc, id);
    const row = out.get(key) ?? { code: disc.code, name, plans: [], bad: false };
    row.plans.push(getStr(d, scope, `plan.${id}.title`, v));
    row.bad ||= !!c && c.state !== 'ok';
    out.set(key, row);
  }
  return [...out.values()];
}
