import { faAngleRight, faArrowLeft } from '@fortawesome/free-solid-svg-icons';
import { Fa } from './Icon';
import { checkCode, type Discount, type PlanId, type Scope } from '../data';
import { get, getPlans, getStr, source, useStore, type Draft } from '../store';

export function Crumbs({ here }: { here?: string }) {
  const go = useStore((s) => s.go);
  return (
    <nav className="c-crumbs">
      <button type="button" className="c-crumb-back" onClick={() => go(here ? 'overview' : 'hub')} aria-label="Back">
        <Fa icon={faArrowLeft} size={20} />
      </button>
      <button type="button" className="c-crumb" onClick={() => go('hub')}>
        Lifecycle Management
      </button>
      <Fa icon={faAngleRight} size={15} className="c-crumb-sep" />
      {here ? (
        <>
          <button type="button" className="c-crumb" onClick={() => go('overview')}>
            Paywall &amp; Checkout
          </button>
          <Fa icon={faAngleRight} size={15} className="c-crumb-sep" />
          <span className="c-crumb-here">{here}</span>
        </>
      ) : (
        <span className="c-crumb-here">Paywall &amp; Checkout</span>
      )}
    </nav>
  );
}

// the discounts on a scope, one entry per code and %
export function liveDiscounts(d: Draft, scope: Scope, v: string | null = null) {
  const out = new Map<string, { code: string; pct: number; plans: string[]; changed: boolean; bad: boolean }>();
  for (const id of getPlans(d, scope, v) as PlanId[]) {
    const disc = get(d, scope, `plan.${id}.discount`, v) as Discount;
    if (!disc || !disc.pct) continue;
    const key = `${disc.code}·${disc.pct}`;
    const c = checkCode(disc, id);
    const row = out.get(key) ?? { code: disc.code, pct: disc.pct, plans: [], changed: false, bad: false };
    row.plans.push(getStr(d, scope, `plan.${id}.title`, v));
    row.changed ||= scope !== 'default' && source(d, scope, `plan.${id}.discount`, v) !== 'default';
    row.bad ||= !!c && c.state !== 'ok';
    out.set(key, row);
  }
  return [...out.values()];
}
