import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { faArrowLeft, faBookmark, faCheck, faChevronDown, faChevronRight, faGripVertical, faLock, faPlus, faXmark } from '@fortawesome/free-solid-svg-icons';
import { Fa } from './Icon';
import { PLANS, hasOffer, offerName, plan, type Badge, type Discount, type Display, type PlanId, type SavedPlan } from '../data';
import { badgeColor, changedKeys, isMember, planNow, same, testFor, useDraft, useStore, viewerOn } from '../store';
import { planView } from '../preview/resolve';
import { money, price, type Price } from '../price';
import { ActualCtl, BadgeCtl, Card, DiscountCtl, DisplayCtl, Field, Mark, Text, Toggle, cx, useCanEdit, useDark, useSetting } from './Setting';

function useV() {
  const d = useDraft();
  const scope = useStore((s) => s.scope);
  const variant = useStore((s) => s.variant);
  const t = scope !== 'default' && scope !== 'profile' ? testFor(d, scope) : undefined;
  return { d, scope, v: t && variant && variant !== 'a' ? variant : null };
}

// what's on the card besides the name and the price, in a few words. The full text is in the preview and one click away
const cap = (x: string) => x[0].toUpperCase() + x.slice(1);
function extras(pv: ReturnType<typeof planView>, dark: boolean) {
  const badge = pv.badge.style !== 'none' && !!pv.badge.text;
  const offer = hasOffer(pv.discount) ? offerName(pv.discount!) : '';
  const both = badge && !!offer && pv.discountBadge;
  return {
    color: badge ? pv.badge.style : null,
    text: [both ? '2 badges' : badge ? `${cap(badgeColor(pv.badge.style, dark))} badge` : '', offer].filter(Boolean).join(' · '),
    full: [badge && pv.badge.text, pv.discountBadge && offer.toUpperCase()].filter(Boolean).join(', ') || undefined,
  };
}

function PlanRow({ id, i, drag, onOpen, onRemove }: { id: PlanId; i?: number; drag?: Record<string, unknown>; onOpen: () => void; onRemove?: () => void }) {
  const { d, scope, v } = useV();
  const pv = planView(d, scope, id, v);
  const n = changedKeys(d, scope, v).filter((k) => k.startsWith(`plan.${id}.`)).length;
  const dark = useDark();
  const x = extras(pv, dark);
  return (
    <div className="pl-row" {...drag}>
      {i !== undefined && (
        <span className="pl-grip" title="Drag to reorder">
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

// Every plan that can go on this paywall: the regular ones, then the saved ones with their own text and price.
// A plan is on a paywall once, so a second version of it takes the place of the first.
function AddPlan({ list }: { list: PlanId[] }) {
  const { d, scope, v } = useV();
  const variant = useStore((s) => s.variant);
  const saved = useStore((s) => s.saved);
  const put = useStore((s) => s.putPlan);
  const forget = useStore((s) => s.forgetPlan);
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
  // which plan it is when the title doesn't say it, the offer, and what it takes the place of
  const line = (id: PlanId, title: string, offer: Discount, on: boolean) => {
    const now = planView(d, scope, id, v);
    const sameName = now.title === title && hasOffer(now.discount) ? ` ${offerName(now.discount)}` : '';
    return [!on && !title.includes(plan(id).name) && plan(id).name, hasOffer(offer) && offerName(offer), on && `Replaces ${now.title}${sameName}`].filter(Boolean).join(' · ');
  };

  type Row = { key: string; title: string; small: string; p: Price; here?: boolean; go: () => void; del?: () => void };
  const regular: Row[] = PLANS.flatMap(({ id }) => {
    const on = list.includes(id);
    if (on && (profile || !changed.some((k) => k.startsWith(`plan.${id}.`)))) return [];
    const plain = v ? d : { ...d, overrides: { ...d.overrides, [scope]: {} } };
    const x = on ? planView(plain, scope, id, null) : planView(d, scope, id, v);
    return [{ key: id, title: x.title, small: line(id, x.title, x.discount, on), p: x.p, go: () => put(id, on ? 'plain' : null) }];
  });
  const kept: Row[] = (profile ? [] : saved).map((x: SavedPlan) => {
    const title = (x.values.title as string) || plan(x.base).name;
    const discount = x.values.discount as Discount;
    const on = list.includes(x.base);
    const here = on && same(x.values, planNow({ ...d, scope, variant }, x.base).values);
    return {
      key: x.id,
      title,
      small: here ? 'On this paywall' : line(x.base, title, discount, on),
      p: price({ id: x.base, actual: x.values.actual as number | null, display: x.values.display as Display, discount }),
      here,
      go: () => put(x.base, x),
      del: () => forget(x.id),
    };
  });
  if (!regular.length && profile) return null;

  const close = () => {
    setOpen(false);
    btn.current?.focus({ preventScroll: true });
  };
  const rows = (list: Row[]) =>
    list.map((x) => (
      <div key={x.key} className="pm-row">
        <button
          type="button"
          disabled={x.here}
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
        {x.del && (
          <button type="button" className="pl-x" title="Delete saved plan" aria-label={`Delete ${x.title} from saved plans`} onClick={x.del}>
            <Fa icon={faXmark} size={12} />
          </button>
        )}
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
        const all = [...menu.current!.querySelectorAll<HTMLButtonElement>('.pm-row > button:first-child:not(:disabled)')];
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
          {!profile && (
            <>
              <h4>Saved plans</h4>
              {rows(kept)}
              {!kept.length && <p>None yet. Open a plan, change it and click Save plan.</p>}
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
  const [drag, setDrag] = useState<number | null>(null);
  const move = (from: number, to: number) => {
    const next = [...list];
    const [x] = next.splice(from, 1);
    next.splice(to, 0, x);
    s.set(next);
  };
  const profile = scope === 'profile';
  // a member can only get what's above their plan, so that's all there is to pre-select for them
  const pv = useStore((x) => x.pv);
  const member = isMember(viewerOn(scope, pv.viewer));
  const canGet = member ? list.filter((id) => plan(id).rank > plan(pv.cur).rank) : list;
  const name = (id: PlanId) => planView(d, scope, id, v).title;
  return (
    <Card title="Plans" aside={<Mark k="plans.list" label="Plans" />}>
      <div className={cx('f', s.mine && 'is-changed', s.variant && 'in-variant')} data-key="plans.list" data-help="plans.list">
        <div className="pl-list">
          {list.map((id, i) => (
            <PlanRow
              key={id}
              id={id}
              i={canEdit ? i : undefined}
              onOpen={() => onOpen(id)}
              onRemove={canEdit ? () => s.set(list.filter((x) => x !== id)) : undefined}
              drag={{
                draggable: canEdit,
                className: cx('pl-row', drag === i && 'is-drag', !canEdit && 'is-read'),
                onDragStart: () => setDrag(i),
                onDragOver: (e: DragEvent) => {
                  e.preventDefault();
                  if (drag !== null && drag !== i) {
                    move(drag, i);
                    setDrag(i);
                  }
                },
                onDragEnd: () => setDrag(null),
              }}
            />
          ))}
          {list.length === 0 && <p className="warn">No plans. People here would have nothing to pick.</p>}
        </div>
        {canEdit && <AddPlan list={list} />}
        <p className="f-hint">
          {canEdit && 'Drag to change the order. × takes a plan off. '}
          {!profile && 'Members only see the plans above the one they have.'}
        </p>
      </div>
      {!profile && (
        <Field k="plans.preselect" label="Pre-selected plan" hint={member && <PreselectHint list={list} canGet={canGet} cur={pv.cur} name={name} />}>
          {(val, set) => (
            <label className="sel">
              <select value={canGet.includes(val as PlanId) ? (val as string) : ''} disabled={!canGet.length} onChange={(e) => set(e.target.value)} aria-label="Pre-selected plan">
                <option value="">{canGet.length ? 'The first plan' : 'No plan to pick'}</option>
                {canGet.map((id) => (
                  <option key={id} value={id}>
                    {name(id)}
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

// why the list is shorter with a member in the preview, and what everyone else gets when it isn't the same
function PreselectHint({ list, canGet, cur, name }: { list: PlanId[]; canGet: PlanId[]; cur: PlanId; name: (id: PlanId) => string }) {
  const set = useSetting('plans.preselect').value as PlanId | '';
  const who = `${plan(cur).name} members`;
  if (!canGet.length) return <>There’s nothing above {plan(cur).name} on this paywall.</>;
  if (set && list.includes(set) && !canGet.includes(set)) return <>{`${who} start on the first plan. Everyone else starts on ${name(set)}.`}</>;
  return <>{`Only what ${who} can upgrade to.`}</>;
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
  const at = list.indexOf(id);
  const move = (to: number) => {
    const next = list.filter((x) => x !== id);
    next.splice(to, 0, id);
    listS.set(next);
  };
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
      <Card title="Price">
      <Field k={k('discount')} label="Discount">
        {(val, set) => <DiscountCtl value={val as Discount} set={set} id={id} actual={pv.actual} display={pv.display} />}
      </Field>
      {hasOffer(pv.discount) && (
        <Field k={k('discountBadge')} label="Discount badge">
          {(val, set) => <Toggle on={!!val} set={set} label={`Show “${offerName(pv.discount!).toUpperCase()}” on the card`} />}
        </Field>
      )}
      {!profile && (
        <>
          <Field k={k('display')} label="Price shows as">
            {(val, set) => <DisplayCtl value={val as Display} set={set} id={id} actual={pv.actual} />}
          </Field>
          <Field k={k('actual')} label="Actual price" hint={`Only if it’s not ${money(p.price)}. It has to match Recurly.`}>
            {(val, set) => <ActualCtl value={val as number | null} set={set} id={id} />}
          </Field>
        </>
      )}
      </Card>
      {canEdit && <div className="pd-foot">
        {shown && list.length > 1 && (
          <span className="pd-move">
            <button type="button" className="link" disabled={at === 0} onClick={() => move(at - 1)}>
              Move up
            </button>
            <button type="button" className="link" disabled={at === list.length - 1} onClick={() => move(at + 1)}>
              Move down
            </button>
          </span>
        )}
        {shown ? (
          <button type="button" className="link is-quiet" onClick={() => listS.set(list.filter((x) => x !== id))}>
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
  if (openPlan) return <PlanDetail id={openPlan} onBack={() => setOpenPlan(null)} />;
  return (
    <>
      {before}
      <PlanList onOpen={setOpenPlan} />
      {after}
    </>
  );
}
