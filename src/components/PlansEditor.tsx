import { useState, type DragEvent, type ReactNode } from 'react';
import { faArrowLeft, faChevronDown, faChevronRight, faGripVertical, faLock, faXmark } from '@fortawesome/free-solid-svg-icons';
import { Fa } from './Icon';
import { PLANS, hasOffer, offerName, plan, type Badge, type Discount, type Display, type PlanId } from '../data';
import { changedKeys, testFor, useDraft, useStore } from '../store';
import { planView } from '../preview/resolve';
import { money } from '../price';
import { ActualCtl, BadgeCtl, Card, DiscountCtl, DisplayCtl, Field, Mark, Text, Toggle, cx, useCanEdit, useSetting } from './Setting';

function useV() {
  const d = useDraft();
  const scope = useStore((s) => s.scope);
  const variant = useStore((s) => s.variant);
  const t = scope !== 'default' && scope !== 'profile' ? testFor(d, scope) : undefined;
  return { d, scope, v: t && variant && variant !== 'a' ? variant : null };
}

// what's on the card besides the name and the price, in a few words. The full text is in the preview and one click away
const BADGE_NAMES = { none: '', default: 'Grey badge', red: 'Red badge', inverse: 'Black badge' };
function extras(pv: ReturnType<typeof planView>) {
  const badge = pv.badge.style !== 'none' && !!pv.badge.text;
  const offer = hasOffer(pv.discount) ? offerName(pv.discount!) : '';
  const both = badge && !!offer && pv.discountBadge;
  return {
    color: badge ? pv.badge.style : null,
    text: [both ? '2 badges' : badge ? BADGE_NAMES[pv.badge.style] : '', offer].filter(Boolean).join(' · '),
    full: [badge && pv.badge.text, pv.discountBadge && offer.toUpperCase()].filter(Boolean).join(', ') || undefined,
  };
}

function PlanRow({ id, i, drag, onOpen, rest, onRemove }: { id: PlanId; i?: number; drag?: Record<string, unknown>; onOpen: () => void; rest?: () => void; onRemove?: () => void }) {
  const { d, scope, v } = useV();
  const pv = planView(d, scope, id, v);
  const n = changedKeys(d, scope, v).filter((k) => k.startsWith(`plan.${id}.`)).length;
  const x = extras(pv);
  return (
    <div className={cx('pl-row', rest && 'is-rest')} {...drag}>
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
              {x.color && <i className={`pl-tag is-${x.color}`} />}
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
      {rest && (
        <button type="button" className="link" onClick={rest}>
          Add
        </button>
      )}
      {onRemove && (
        <button type="button" className="pl-x" title="Remove from this paywall" aria-label={`Remove ${pv.title}`} onClick={onRemove}>
          <Fa icon={faXmark} size={12} />
        </button>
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
  const rest = PLANS.map((p) => p.id).filter((id) => !list.includes(id));
  const move = (from: number, to: number) => {
    const next = [...list];
    const [x] = next.splice(from, 1);
    next.splice(to, 0, x);
    s.set(next);
  };
  const profile = scope === 'profile';
  return (
    <Card title="Plans" aside={<Mark k="plans.list" label="Plans" />}>
      <div className={cx('f', s.mine && 'is-changed', s.variant && 'in-variant')} data-key="plans.list">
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
        {canEdit && rest.length > 0 && (
          <p className="pl-add">
            Add
            {rest.map((id) => (
              <button key={id} type="button" className="link" onClick={() => s.set([...list, id])}>
                {plan(id).name}
              </button>
            ))}
          </p>
        )}
        <p className="f-hint">
          {canEdit && 'Drag to change the order. × takes a plan off. '}
          {!profile && 'Members only see the plans above the one they have.'}
        </p>
      </div>
      {!profile && (
        <Field k="plans.preselect" label="Selected when it opens">
          {(val, set) => (
            <label className="sel">
              <select value={(val as string) ?? ''} onChange={(e) => set(e.target.value)} aria-label="Selected when it opens">
                <option value="">The first plan</option>
                {list.map((id) => (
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
  const at = list.indexOf(id);
  const move = (to: number) => {
    const next = list.filter((x) => x !== id);
    next.splice(to, 0, id);
    listS.set(next);
  };
  return (
    <div className="pd" id={`plan-${id}`}>
      <div className="pd-top">
        <button type="button" className="back" onClick={onBack}>
          <Fa icon={faArrowLeft} size={12} /> {profile ? 'All plans' : 'Paywall'}
        </button>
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
