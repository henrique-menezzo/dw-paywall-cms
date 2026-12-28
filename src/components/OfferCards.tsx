import { faArrowLeft, faChevronDown, faChevronRight, faImage } from '@fortawesome/free-solid-svg-icons';
import { Fa } from './Icon';
import { MEMBER_PLANS, PLANS, plan, type Discount, type OfferCard, type PlanId } from '../data';
import { money } from '../price';
import { get, useDraft, useStore } from '../store';
import { Card, Chips, cx, Plain, Seg, Text, Toggle, useCanEdit } from './Setting';

const B = import.meta.env.BASE_URL + 'img/';
const src = (img: string) => (img.startsWith('img/') ? B + img.slice(4) : img);

// one Manage Membership offer card: who sees it, what it upgrades them to, and the card itself
function OfferEditor({ o, onBack, many }: { o: OfferCard; onBack: () => void; many: boolean }) {
  const edit = useStore((s) => s.editOffer);
  const remove = useStore((s) => s.removeOffer);
  const add = useStore((s) => s.addOffer);
  const setPv = useStore((s) => s.setPv);
  const canEdit = useCanEdit();
  const d = useDraft();
  const e = (patch: Partial<OfferCard>) => edit(o.id, patch);
  const disc = get(d, 'manageMembershipOffer', `plan.${o.targetPlan}.discount`) as Discount;
  const target = plan(o.targetPlan);
  const first = disc ? Math.round(target.price * (1 - disc.pct / 100) * 100) / 100 : target.price;
  const saved = Math.round((target.price - first) * 100) / 100;
  // prices typed in the copy have to match what checkout charges
  const typed = [...`${o.headline} ${o.details}`.matchAll(/\$([\d,]+(?:\.\d{2})?)/g)].map((m) => Number(m[1].replace(/,/g, '')));
  const off = typed.filter((n) => ![first, saved, target.price].some((k) => Math.abs(k - n) < 0.005));
  const bad = o.sourcePlans.filter((p) => plan(p).rank >= target.rank);
  return (
    <div className="pd">
      {many && (
        <div className="pd-top">
          <button type="button" className="back" onClick={onBack}>
            <Fa icon={faArrowLeft} size={12} /> All offer cards
          </button>
        </div>
      )}
      <Card title="Offer">
      <div className="f is-row">
        <span className="f-label">Show this card</span>
        <Toggle on={o.on} set={(on) => e({ on })} name="Show this card" />
      </div>
      <Plain label="Who sees it" hint={bad.length ? undefined : 'Members on these plans see it on Manage Membership.'}>
        <Chips<PlanId>
          value={o.sourcePlans}
          set={(sourcePlans) => {
            e({ sourcePlans });
            const added = sourcePlans.find((p) => !o.sourcePlans.includes(p));
            if (added) setPv({ cur: added, step: 0 });
          }}
          options={MEMBER_PLANS.map((p) => ({ value: p, label: plan(p).name, off: plan(p).rank >= target.rank }))}
        />
        {bad.length > 0 && <p className="warn">{bad.map((p) => plan(p).name).join(', ')} members can’t upgrade to {target.name}.</p>}
      </Plain>
      <Plain label="Upgrades them to" hint={disc ? `${disc.pct}% off with ${disc.code}: ${money(first)} the first year, then ${money(target.price)}.` : `Full price, ${money(target.price)}.`}>
        <label className="sel">
          <select value={o.targetPlan} onChange={(ev) => e({ targetPlan: ev.target.value as PlanId })}>
            {PLANS.filter((p) => p.rank > 0).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <Fa icon={faChevronDown} size={11} />
        </label>
      </Plain>
      <div className="f is-row">
        <span className="f-label">{disc ? `Show “${disc.pct}% OFF” on the card` : 'Show the discount on the card'}</span>
        <Toggle on={o.discountBadge} set={(on) => e({ discountBadge: on })} name="Show the discount on the card" />
      </div>
      </Card>
      <Card title="Image">
      <Plain label="Image">
        <div className="img">
          {o.image ? <img src={src(o.image)} alt={o.alt} /> : <span>16:9, 1920×1080 or larger</span>}
          <div>
            <button type="button" className="link" onClick={() => e({ image: 'img/mm-offer.jpg' })}>
              {o.image ? 'Replace' : 'Upload'}
            </button>
            {o.image && (
              <button type="button" className="link is-quiet" onClick={() => e({ image: '' })}>
                Remove
              </button>
            )}
          </div>
        </div>
        <input className="i" value={o.alt} placeholder="Alt text: what the image says" aria-label="Alt text" onChange={(ev) => e({ alt: ev.target.value })} />
      </Plain>
      </Card>
      <Card title="Text">
      <Plain label="Badge">
        <div className="badge-ctl">
          <Seg
            value={o.badge.show ? o.badge.style : 'none'}
            set={(st) => e({ badge: st === 'none' ? { ...o.badge, show: false } : { show: true, style: st, text: o.badge.text || 'SPECIAL OFFER' } })}
            options={[
              { value: 'none', label: 'None' },
              { value: 'default', label: <em className="dw-badge is-default">Grey</em> },
              { value: 'red', label: <em className="dw-badge is-red">Red</em> },
              { value: 'inverse', label: <em className="dw-badge is-inverse">Black</em> },
            ]}
          />
          {o.badge.show && <input className="i" value={o.badge.text} onChange={(ev) => e({ badge: { ...o.badge, text: ev.target.value.toUpperCase() } })} />}
        </div>
      </Plain>
      <Plain label="Headline">
        <Text value={o.headline} set={(v) => e({ headline: v as string })} />
      </Plain>
      <Plain label="Details">
        <Text value={o.details} set={(v) => e({ details: v as string })} area />
        {typed.length > 0 &&
          (off.length ? (
            <p className="check is-bad">
              The copy says {off.map((n) => money(n)).join(', ')}. Change it to {money(first)}, what checkout charges ({money(saved)} off).
            </p>
          ) : (
            <p className="check is-ok">✓ Prices match checkout</p>
          ))}
      </Plain>
      <Plain label="Button">
        <Text value={o.cta} set={(v) => e({ cta: v as string })} />
      </Plain>
      </Card>
      {canEdit && <div className="pd-foot">
        <button type="button" className="link" onClick={add}>
          Add another card
        </button>
        <button
          type="button"
          className="link is-quiet"
          onClick={() => {
            remove(o.id);
            onBack();
          }}
        >
          Delete this card
        </button>
      </div>}
    </div>
  );
}

export function OfferCards() {
  const offers = useStore((s) => s.offers);
  const open = useStore((s) => s.openOffer);
  const setOpen = useStore((s) => s.setOpenOffer);
  const add = useStore((s) => s.addOffer);
  const setPv = useStore((s) => s.setPv);
  const canEdit = useCanEdit();
  const many = offers.length > 1;
  const cur = offers.find((o) => o.id === open) ?? (!many ? offers[0] : undefined);
  if (cur) return <OfferEditor o={cur} many={many} onBack={() => setOpen(null)} />;
  return (
    <Card title="Offer cards">
      <div className="pl-list">
        {offers.map((o) => (
          <div key={o.id} className={cx('pl-row', !o.on && 'is-rest')}>
            <button
              type="button"
              className="pl-main"
              onClick={() => {
                setOpen(o.id);
                setPv({ step: 0 });
              }}
            >
              <span className="pl-thumb">{o.image ? <img src={src(o.image)} alt="" /> : <Fa icon={faImage} size={12} />}</span>
              <span className="pl-name">{o.headline || 'Untitled card'}</span>
              <span className="pl-price">{o.on ? 'On' : 'Off'}</span>
              <Fa icon={faChevronRight} size={11} className="pl-chev" />
            </button>
          </div>
        ))}
      </div>
      {canEdit && (
        <button type="button" className="link" onClick={add}>
          New offer card
        </button>
      )}
    </Card>
  );
}
