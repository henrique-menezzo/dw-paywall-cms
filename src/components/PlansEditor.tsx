import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { faArrowLeft, faBookmark, faCheck, faChevronDown, faChevronRight, faGripVertical, faLock, faPlus, faXmark } from '@fortawesome/free-solid-svg-icons';
import { Fa } from './Icon';
import { PLANS, PRICES, canChange, hasOffer, offerFor, offerName, plan, type Badge, type Discount, type Display, type PlanId, type SavedPlan } from '../data';
import { badgeColor, changedKeys, isMember, planNow, same, testFor, useDraft, useStore, viewerOn } from '../store';
import { forMember, planView, type PlanView } from '../preview/resolve';
import { money, price, type Price } from '../price';
import { BadgeCtl, Card, DiscountCtl, DisplayCtl, Field, Mark, Text, Toggle, cx, useCanEdit, useDark, useSetting } from './Setting';

function useV() {
  const d = useDraft();
  const scope = useStore((s) => s.scope);
  const variant = useStore((s) => s.variant);
  const t = scope !== 'default' && scope !== 'profile' ? testFor(d, scope) : undefined;
  return { d, scope, v: t && variant && variant !== 'a' ? variant : null };
}
// what a plan costs depends on who's looking, so the list says the same as the preview
function useSeen() {
  const scope = useStore((s) => s.scope);
  const pv = useStore((s) => s.pv);
  const member = isMember(viewerOn(scope, pv.viewer));
  // their price is an upgrade offer, which isn't a discount someone gives here
  const off = (x: PlanView) => x.discount && (member ? 'Upgrade offer' : offerName(x.discount));
  return { seen: (x: PlanView) => (member ? forMember(x, pv.cur) : x), off };
}
// With a member in the preview, the editor only has what they can move up to: the plan they have and the ones below it
// aren't on their paywall. Profile is the exception, since Manage Membership lists every plan
function useCanGet() {
  const scope = useStore((s) => s.scope);
  const pv = useStore((s) => s.pv);
  const member = scope !== 'profile' && isMember(viewerOn(scope, pv.viewer));
  return { member, cur: pv.cur, canGet: (id: PlanId) => !member || plan(id).rank > plan(pv.cur).rank };
}

// what's on the card besides the name and the price, in a few words. The full text is in the preview and one click away
const cap = (x: string) => x[0].toUpperCase() + x.slice(1);
function extras(pv: PlanView, dark: boolean, off?: string) {
  const badge = pv.badge.style !== 'none' && !!pv.badge.text;
  return {
    color: badge ? pv.badge.style : null,
    text: [badge && `${cap(badgeColor(pv.badge.style, dark))} badge`, off].filter(Boolean).join(' · '),
    full: badge ? pv.badge.text : undefined,
  };
}

function PlanRow({ id, onStep, drag, onOpen, onRemove }: { id: PlanId; onStep?: (by: number) => void; drag?: Record<string, unknown>; onOpen: () => void; onRemove?: () => void }) {
  const { d, scope, v } = useV();
  const { seen, off } = useSeen();
  const pv = seen(planView(d, scope, id, v));
  const n = changedKeys(d, scope, v).filter((k) => k.startsWith(`plan.${id}.`)).length;
  const dark = useDark();
  const x = extras(pv, dark, off(pv));
  return (
    <div className="pl-row" {...drag}>
      {onStep && (
        // dragging needs a mouse, so the handle also takes the arrow keys
        <span
          className="pl-grip"
          title="Drag to reorder"
          role="button"
          tabIndex={0}
          aria-label={`Reorder ${pv.title} with the up and down arrows`}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
            e.preventDefault();
            const me = e.currentTarget;
            onStep(e.key === 'ArrowUp' ? -1 : 1);
            requestAnimationFrame(() => me.focus());
          }}
        >
          <Fa icon={faGripVertical} size={12} />
        </span>
      )}
      <button type="button" className="pl-main" onClick={onOpen}>
        <span className="pl-name">
          <b>
            {n > 0 && <i className={cx('dot', v && 'is-variant')} />}
            {pv.title}
          </b>
          {x.text && (
            <small title={x.full}>
              {x.color && <i className={cx('pl-tag', `is-${x.color}`, dark && 'is-dark')} />}
              {x.text}
            </small>
          )}
        </span>
        <span className="pl-price">
          {pv.p.big}
          {pv.p.per}
        </span>
        <Fa icon={faChevronRight} size={11} className="pl-chev" />
      </button>
      {onRemove && (
        <button type="button" className="pl-x" title="Remove from this paywall" aria-label={`Remove ${pv.title}`} onClick={onRemove}>
          <Fa icon={faXmark} size={12} />
        </button>
      )}
    </div>
  );
}

// Every plan that can go on this paywall: the regular ones, then the saved ones with their own text and discount.
// A plan is on a paywall once, so a second version of it takes the place of the first.
function AddPlan({ list }: { list: PlanId[] }) {
  const { d, scope, v } = useV();
  const variant = useStore((s) => s.variant);
  const saved = useStore((s) => s.saved);
  const put = useStore((s) => s.putPlan);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    menu.current?.scrollIntoView({ block: 'nearest' });
    menu.current?.querySelector<HTMLButtonElement>('.pm-row > button')?.focus({ preventScroll: true });
    const off = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', off);
    return () => document.removeEventListener('mousedown', off);
  }, [open]);

  const profile = scope === 'profile';
  const changed = changedKeys(d, scope, v);
  const { seen, off } = useSeen();
  const { member, canGet } = useCanGet();
  // which plan it is when the title doesn't say it, what's off, and what it takes the place of
  const line = (x: PlanView, on: boolean) => {
    const now = seen(planView(d, scope, x.id, v));
    const sameName = now.title === x.title && now.discount && !member ? ` ${offerName(now.discount)}` : '';
    return [!on && !x.title.includes(plan(x.id).name) && plan(x.id).name, off(x), on && `Replaces ${now.title}${sameName}`].filter(Boolean).join(' · ');
  };

  type Row = { key: string; title: string; small: string; p: Price; go: () => void };
  const regular: Row[] = PLANS.flatMap(({ id }) => {
    const on = list.includes(id);
    if (!canGet(id)) return [];
    if (on && (profile || !changed.some((k) => k.startsWith(`plan.${id}.`)))) return [];
    const plain = v ? d : { ...d, overrides: { ...d.overrides, [scope]: {} } };
    const x = seen(on ? planView(plain, scope, id, null) : planView(d, scope, id, v));
    return [{ key: id, title: x.title, small: line(x, on), p: x.p, go: () => put(id, on ? 'plain' : null) }];
  });
  // the one that's already here isn't something to add
  const kept: Row[] = (profile ? [] : saved).flatMap((x: SavedPlan) => {
    if (!canGet(x.base)) return [];
    const title = (x.values.title as string) || plan(x.base).name;
    const display = (x.values.display as Display) ?? 'whole';
    const set = x.values.discount as Discount | null;
    const discount = hasOffer(set) ? set : undefined;
    const view = seen({ ...planView(d, scope, x.base, v), title, display, discount, p: price({ id: x.base, display, discount }) });
    const on = list.includes(x.base);
    if (on && same(x.values, planNow({ ...d, scope, variant }, x.base).values)) return [];
    return [{
      key: x.id,
      title,
      small: line(view, on),
      p: view.p,
      go: () => put(x.base, x),
    }];
  });
  if (!regular.length && !kept.length) return null;

  const close = () => {
    setOpen(false);
    btn.current?.focus({ preventScroll: true });
  };
  const rows = (list: Row[]) =>
    list.map((x) => (
      <div key={x.key} className="pm-row">
        <button
          type="button"
          onClick={() => {
            x.go();
            close();
          }}
        >
          <span className="pl-name">
            <b>{x.title}</b>
            {x.small && <small>{x.small}</small>}
          </span>
          <span className="pl-price">
            {x.p.big}
            {x.p.per}
          </span>
        </button>
      </div>
    ));
  return (
    <div
      className="pm"
      ref={ref}
      onKeyDown={(e) => {
        if (!open) return;
        if (e.key === 'Escape') close();
        const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        const all = [...menu.current!.querySelectorAll<HTMLButtonElement>('.pm-row > button')];
        all[(all.indexOf(document.activeElement as HTMLButtonElement) + step + all.length) % all.length]?.focus();
      }}
    >
      <button type="button" className="pm-btn" data-help="add-plan" ref={btn} aria-expanded={open} onClick={() => setOpen(!open)}>
        <Fa icon={faPlus} size={12} />
        Add a plan
        <Fa icon={faChevronDown} size={11} className="pm-chev" />
      </button>
      {open && (
        <div className="pm-menu" ref={menu} role="group" aria-label="Add a plan">
          {regular.length > 0 && (
            <>
              <h4>Plans</h4>
              {rows(regular)}
            </>
          )}
          {kept.length > 0 && (
            <>
              <h4>Saved plans</h4>
              {rows(kept)}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function PlanList({ onOpen }: { onOpen: (id: PlanId) => void }) {
  const s = useSetting('plans.list');
  const { d, scope, v } = useV();
  const canEdit = useCanEdit();
  const list = (s.value as PlanId[]) ?? [];
  const [drag, setDrag] = useState<PlanId | null>(null);
  const move = (id: PlanId, to: PlanId) => {
    const next = list.filter((x) => x !== id);
    next.splice(list.indexOf(to), 0, id);
    s.set(next);
  };
  const profile = scope === 'profile';
  const { member, cur, canGet } = useCanGet();
  const seen = list.filter(canGet);
  const who = `${plan(cur).name} members`;
  // everyone else can start on a plan this member doesn't see
  const first = useSetting('plans.preselect').value as PlanId | '';
  const apart = member && seen.length > 0 && !!first && list.includes(first) && !seen.includes(first);
  return (
    <Card title="Plans" aside={<Mark k="plans.list" label="Plans" />}>
      <div className={cx('f', s.mine && 'is-changed', s.variant && 'in-variant')} data-key="plans.list" data-help="plans.list">
        <div className="pl-list">
          {seen.map((id, i) => (
            <PlanRow
              key={id}
              id={id}
              onStep={canEdit ? (by) => seen[i + by] && move(id, seen[i + by]) : undefined}
              onOpen={() => onOpen(id)}
              onRemove={canEdit ? () => s.set(list.filter((x) => x !== id)) : undefined}
              drag={{
                draggable: canEdit,
                className: cx('pl-row', drag === id && 'is-drag', !canEdit && 'is-read'),
                onDragStart: () => setDrag(id),
                onDragOver: (e: DragEvent) => {
                  e.preventDefault();
                  if (drag && drag !== id) move(drag, id);
                },
                onDragEnd: () => setDrag(null),
              }}
            />
          ))}
          {list.length === 0 && <p className="warn">No plans. People here would have nothing to pick.</p>}
          {list.length > 0 && !seen.length && <p className="pl-none">{`There’s nothing above ${plan(cur).name} on this paywall.`}</p>}
        </div>
        {canEdit && <AddPlan list={list} />}
        <p className="f-hint">
          {seen.length < list.length && scope !== 'manageMembershipOffer' ? (
            <>
              {`Only what ${who} can upgrade to. Pick Free above the preview to see every plan.`}
            </>
          ) : (
            <>
              {canEdit && 'Drag to change the order. × takes a plan off. '}
              {!profile && 'Members only see the plans above the one they have.'}
            </>
          )}
        </p>
      </div>
      {!profile && (
        <Field k="plans.preselect" label="Pre-selected plan" hint={apart ? `${who} start on the first plan. Everyone else starts on ${planView(d, scope, first as PlanId, v).title}.` : undefined}>
          {(val, set) => (
            <label className="sel">
              <select value={seen.includes(val as PlanId) ? (val as string) : ''} disabled={!seen.length} onChange={(e) => set(e.target.value)} aria-label="Pre-selected plan">
                <option value="">{seen.length ? 'The first plan' : 'No plan to pick'}</option>
                {seen.map((id) => (
                  <option key={id} value={id}>
                    {planView(d, scope, id, v).title}
                  </option>
                ))}
              </select>
              <Fa icon={faChevronDown} size={11} />
            </label>
          )}
        </Field>
      )}
    </Card>
  );
}

function PlanDetail({ id, onBack }: { id: PlanId; onBack: () => void }) {
  const { d, scope, v } = useV();
  const canEdit = useCanEdit();
  const listS = useSetting('plans.list');
  const list = (listS.value as PlanId[]) ?? [];
  const pv = planView(d, scope, id, v);
  const k = (f: string) => `plan.${id}.${f}`;
  const p = plan(id);
  const profile = scope === 'profile';
  const shown = list.includes(id);
  return (
    <div className="pd" id={`plan-${id}`}>
      <div className="pd-top">
        <div className="pd-bar">
          <button type="button" className="back" onClick={onBack}>
            <Fa icon={faArrowLeft} size={12} /> {profile ? 'All plans' : 'Paywall'}
          </button>
          {canEdit && !profile && <SavePlan id={id} />}
        </div>
        <div className="pd-head">
          <h3>{pv.title}</h3>
          <span className="lock" title="Links the plan to checkout and Recurly. It can’t change.">
            <Fa icon={faLock} size={9} /> {id}
          </span>
          {!shown && <span className="pd-off">Not shown here</span>}
        </div>
      </div>
      {!profile && (
        <Card title="Text">
          <Field k={k('title')} label="Title">
            {(val, set) => <Text value={val} set={set} placeholder={p.name} />}
          </Field>
          <Field k={k('desc')} label="Description">
            {(val, set) => <Text value={val} set={set} area />}
          </Field>
          <Field k={k('cta')} label="Button" hint={pv.cta ? undefined : 'Empty uses the paywall button.'}>
            {(val, set) => <Text value={val} set={set} placeholder="Paywall button" />}
          </Field>
          <Field k={k('badge')} label="Badge">
            {(val, set) => <BadgeCtl value={val as Badge} set={set} />}
          </Field>
        </Card>
      )}
      <PriceCard id={id} pv={pv} />
      {canEdit && <div className="pd-foot">
        {shown ? (
          <button type="button" className="link is-quiet" onClick={() => {
            listS.set(list.filter((x) => x !== id));
            onBack();
          }}>
            Remove from this paywall
          </button>
        ) : (
          <button type="button" className="link" onClick={() => listS.set([...list, id])}>
            Show on this paywall
          </button>
        )}
      </div>}
    </div>
  );
}

// The price and what members pay to upgrade are read only: they're managed in Lifecycle Management. What can change here
// is the discount for people without a subscription, and how the price is written.
const PER = { year: 'a year', month: 'a month', once: 'one time' };
function PriceCard({ id, pv }: { id: PlanId; pv: PlanView }) {
  const { scope, v } = useV();
  const { member, cur } = useCanGet();
  const k = (f: string) => `plan.${id}.${f}`;
  const p = plan(id);
  // Members upgrade, at the price Lifecycle Management has for them. A discount is only for No account and Free
  const profile = scope === 'profile';
  const offer = profile ? offerFor(id) : member ? offerFor(id, cur) : undefined;
  const set = useSetting(k('discount')).value as Discount | null;
  const off = member ? offer : hasOffer(set) ? set : undefined;
  // the badge is one switch for both
  const other = member ? (scope !== 'manageMembershipOffer' && hasOffer(set) ? set : undefined) : offerFor(id);
  return (
    <Card title="Price">
      <div className="f pr" data-help={k('price')}>
        <dl>
          <div>
            <dt>Full price</dt>
            <dd>
              {money(p.price)} {PER[p.cadence]}
            </dd>
          </div>
          {offer && (
            <div>
              <dt>{profile ? 'Members upgrading' : 'Upgrade offer'}</dt>
              <dd>
                {money(price({ id, display: 'whole', discount: offer }).first)} the first year, {offerName(offer)}
              </dd>
            </div>
          )}
        </dl>
        <p className="f-hint">Set in Lifecycle Management, the same for every initiator.</p>
      </div>
      {!profile && !member && (
        <Field k={k('discount')} label="Discount" hint="Only for No account and Free.">
          {(val, set) => <DiscountCtl value={val as Discount | null} set={set} id={id} display={pv.display} />}
        </Field>
      )}
      {!profile && off && canChange(k('discountBadge'), !!v) && (
        <Field
          k={k('discountBadge')}
          label="Discount badge"
          hint={other && `Also turns on “${offerName(other).toUpperCase()}” for ${member ? 'No account and Free' : 'members who upgrade'}.`}
        >
          {(val, set) => <Toggle on={!!val} set={set} label={`Show “${offerName(off).toUpperCase()}” on the card`} />}
        </Field>
      )}
      {scope !== 'profile' &&
        p.cadence !== 'once' &&
        (PRICES ? (
          <Field k={k('display')} label="Price shows as">
            {(val, set) => <DisplayCtl value={val as Display} set={set} id={id} />}
          </Field>
        ) : (
          <div className="f" data-help={k('display')}>
            <div className="f-head">
              <span className="f-label">Price shows as</span>
              <em className="pill">Coming soon</em>
            </div>
            <fieldset className="ctl is-soon" disabled>
              <DisplayCtl value={pv.display} set={() => {}} id={id} />
            </fieldset>
          </div>
        ))}
    </Card>
  );
}

// Keeps this plan for other paywalls. A plan nobody changed is already in the list, so there's nothing to save yet.
function SavePlan({ id }: { id: PlanId }) {
  const { d, scope, v } = useV();
  const saved = useStore((s) => s.saved);
  const save = useStore((s) => s.savePlan);
  const now = planNow({ ...d, scope, variant: v }, id);
  if (saved.some((x) => x.base === id && same(x.values, now.values)))
    return (
      <span className="pd-saved" data-help="save-plan">
        <Fa icon={faCheck} size={12} /> In your saved plans
      </span>
    );
  if (scope !== 'default' && same(now.values, planNow({ ...d, scope: 'default', variant: null }, id).values)) return null;
  return (
    <button type="button" className="back" data-help="save-plan" title="Use it on other paywalls too" onClick={() => save(id)}>
      <Fa icon={faBookmark} size={12} /> Save plan
    </button>
  );
}

// a plan opens in place of the whole tab; the paywall's own fields sit around the list
export function PlansEditor({ before, after }: { before?: ReactNode; after?: ReactNode }) {
  const openPlan = useStore((s) => s.openPlan);
  const setOpenPlan = useStore((s) => s.setOpenPlan);
  const { canGet } = useCanGet();
  // a plan the member in the preview already has isn't on their paywall, so its page isn't either
  if (openPlan && canGet(openPlan)) return <PlanDetail id={openPlan} onBack={() => setOpenPlan(null)} />;
  return (
    <>
      {before}
      <PlanList onOpen={setOpenPlan} />
      {after}
    </>
  );
}
