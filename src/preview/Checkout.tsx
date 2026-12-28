import { useState, type ReactNode } from 'react';
import { offerName, plan, type PlanId } from '../data';
import { money, money2 } from '../price';
import type { Device } from '../store';
import { fill, type Cfg, type PlanView } from './resolve';
import { I, Logo, cx } from './bits';

// The checkout pop-up as dailywire.com has it today (checkoutModal on the site), measured on Dec 28, 2026.
// Someone with a card on file sees plans and payment on one screen, which the site calls express checkout.
// Everyone else picks a plan first, then pays. The title, plans and prices come from the CMS. The rest is the site's.

export type BusyState = 'idle' | 'busy' | 'done';
type BadgeOut = { text: string; style: 'red' | 'default' | 'inverse' };

export function badgesOf(v: PlanView): BadgeOut[] {
  const out: BadgeOut[] = [];
  if (v.badge.style !== 'none' && v.badge.text) out.push({ text: v.badge.text, style: v.badge.style });
  if (v.discountBadge && v.discount) out.push({ text: offerName(v.discount).toUpperCase(), style: 'inverse' });
  return out;
}
const TONE = { red: 'is-brand', default: 'is-neutral', inverse: 'is-inverse' };
const Tag = ({ b }: { b: BadgeOut }) => <em className={cx('dw-tbadge', TONE[b.style])}>{b.text}</em>;

// ---------- the box ----------
// With a title it's a payment screen (title and back arrow). Without one it's the plan screen, with the account on top.
function Popup({ device, label, title, onBack, onClose, foot, className, children }: { device: Device; label: string; title?: string; onBack?: () => void; onClose: () => void; foot: ReactNode; className?: string; children: ReactNode }) {
  return (
    <div className="dw-layer">
      <div className="dw-dim" />
      <div className={cx('dw-cm', device === 'mobile' ? 'is-m' : 'is-d', className)} role="dialog" aria-modal aria-label={label}>
        {onBack && (
          <button type="button" className="dw-cm-back" onClick={onBack} aria-label="Back">
            <I n="back" s={20} />
          </button>
        )}
        {title && <h2 className="dw-cm-title">{title}</h2>}
        <button type="button" className="dw-cm-x" onClick={onClose} aria-label="Close">
          <I n="x" s={18} />
        </button>
        <div className="dw-cm-scroll">{children}</div>
        <div className="dw-cm-bottom">{foot}</div>
      </div>
    </div>
  );
}

const Account = () => (
  <div className="dw-cm-top">
    <span>jan***oe@gmail.com</span>
  </div>
);
const Secure = () => (
  <p className="dw-secure">
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.17" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M7 1.17l4.67 1.94v3.5c0 3.11-1.95 5.25-4.67 6.22-2.72-.97-4.67-3.11-4.67-6.22v-3.5z" />
      <path d="M5.25 7l1.17 1.17 2.33-2.34" />
    </svg>
    Secure and Encrypted
  </p>
);
const MasterCard = ({ w = 32 }: { w?: number }) => (
  <svg width={w} height={(w * 20) / 32} viewBox="0 0 32 20" aria-hidden>
    <circle cx="10" cy="10" r="10" fill="#eb001b" />
    <circle cx="22" cy="10" r="10" fill="#f79e1b" />
    <path d="M16 2a10 10 0 0 1 0 16 10 10 0 0 1 0-16z" fill="#ff5f00" />
  </svg>
);

function Cta({ label, state = 'idle', busy, done, onGo }: { label: string; state?: BusyState; busy?: string; done?: string; onGo: () => void }) {
  return (
    <button type="button" className={cx('dw-cm-cta', state === 'done' && 'is-done')} onClick={onGo} disabled={state !== 'idle'}>
      {state === 'busy' ? (
        <>
          <i className="dw-spin" aria-label={busy ? undefined : 'Working'} />
          {busy}
        </>
      ) : state === 'done' ? (
        <>
          <I n="check-circle" s={18} />
          {done}
        </>
      ) : (
        <span>{label}</span>
      )}
    </button>
  );
}

// ---------- plans ----------
type Tile = { id: PlanId; title: string; was?: string; big: string; per?: string; cap?: string; desc?: string; badges: BadgeOut[] };
const tileOf = (v: PlanView): Tile => ({
  id: v.id,
  title: v.title,
  was: v.p.was,
  big: v.p.big,
  per: v.p.per,
  cap: plan(v.id).cadence === 'month' ? undefined : v.p.billed,
  desc: v.desc,
  badges: badgesOf(v),
});

function Tiles({ items, value, onPick, disabled, label = 'Choose a plan' }: { items: Tile[]; value: PlanId; onPick: (id: PlanId) => void; disabled?: boolean; label?: string }) {
  return (
    <div className={cx('dw-tiles', items.length > 1 && 'is-left', items.length > 2 && 'is-compact')} role="radiogroup" aria-label={label}>
      {items.map((x) => (
        <button key={x.id} type="button" role="radio" data-plan={x.id} aria-checked={x.id === value} disabled={disabled} className={cx('dw-tile', x.id === value && 'is-on')} onClick={() => onPick(x.id)}>
          {x.badges.length > 0 && (
            <span className="dw-tile-badges">
              {x.badges.map((b) => (
                <Tag key={b.text} b={b} />
              ))}
            </span>
          )}
          <span className="dw-tile-title">{x.title}</span>
          <span className="dw-tile-price">
            {x.was && <s>{x.was}</s>}
            <b>{x.big}</b>
            {x.per && <small>{x.per}</small>}
          </span>
          {x.cap && <span className="dw-tile-cap">{x.cap}</span>}
          {x.desc && <span className="dw-tile-ben">{x.desc}</span>}
        </button>
      ))}
    </div>
  );
}

function PlanHead({ title, sub, plans, chosen, onPick, disabled }: { title: string; sub: string; plans: PlanView[]; chosen: PlanId; onPick: (id: PlanId) => void; disabled?: boolean }) {
  return (
    <div className="dw-cm-plans">
      <div className="dw-cm-logo">
        <Logo w={140} />
      </div>
      <div className="dw-cm-head">
        <h2>{title}</h2>
        {sub && <p>{sub}</p>}
      </div>
      <Tiles items={plans.map(tileOf)} value={chosen} onPick={onPick} disabled={disabled} />
    </div>
  );
}

type PlanProps = { device: Device; title: string; sub: string; plans: PlanView[]; chosen: PlanView; onPick: (id: PlanId) => void; onClose: () => void };

// ---------- 1. pick a plan (no card on file yet) ----------
export function PlanStep({ device, title, sub, plans, chosen, onPick, onClose, cta, onCta, link }: PlanProps & { cta: string; onCta: () => void; link: string }) {
  return (
    <Popup
      device={device}
      label="Choose Your Plan"
      onClose={onClose}
      className="is-plan"
      foot={
        <>
          <Cta label={cta} onGo={onCta} />
          {link && (
            <button type="button" className="dw-cm-link" onClick={onClose}>
              {link}
            </button>
          )}
        </>
      }
    >
      <Account />
      <PlanHead title={title} sub={sub} plans={plans} chosen={chosen.id} onPick={onPick} />
    </Popup>
  );
}

// ---------- the same screen with a card on file: plans and payment together ----------
export type Line = [label: string, value: string, kind?: 'credit' | 'total'];
const Lines = ({ rows }: { rows: Line[] }) => (
  <div className="dw-prorate">
    {rows.map(([a, b, k], i) => (
      <p key={i} className={cx(k && `is-${k}`)}>
        <span>{a}</span>
        <span>{b}</span>
      </p>
    ))}
  </div>
);

export function ExpressStep({ device, title, sub, plans, chosen, onPick, onClose, cta = 'Agree and Continue', state, busy, done, lines, onCta, onMethod }: PlanProps & { cta?: string; state?: BusyState; busy?: string; done?: string; lines?: Line[]; onCta: () => void; onMethod: (kind: 'add' | 'edit') => void }) {
  return (
    <Popup
      device={device}
      label="Choose Your Plan"
      onClose={onClose}
      className="is-express"
      foot={
        <>
          <Cta label={cta} state={state} busy={busy} done={done} onGo={onCta} />
          <Secure />
        </>
      }
    >
      <Account />
      <PlanHead title={title} sub={sub} plans={plans} chosen={chosen.id} onPick={onPick} disabled={!!state && state !== 'idle'} />
      <div className="dw-cm-settle">
        <div className="dw-methods">
          <div className="dw-methods-h">
            <p>Payment method</p>
            <button type="button" onClick={() => onMethod('add')}>
              Add payment method
            </button>
          </div>
          <div className="dw-mrow">
            <span className="dw-mrow-card">
              <MasterCard />
              <span>
                <i>MasterCard </i>•••• 6526 (11/29)
              </span>
            </span>
            <span className="dw-mrow-side">
              <button type="button" onClick={() => onMethod('edit')}>
                Edit
              </button>
              <i className="dw-mradio" />
            </span>
          </div>
          {lines && <Lines rows={lines} />}
        </div>
        {!lines && <span className="dw-code-link">Have an offer code?</span>}
        <Terms v={chosen} cta={cta} />
      </div>
    </Popup>
  );
}

// The site writes these, so the CMS doesn't edit them
function Terms({ v, cta }: { v: PlanView; cta: string }) {
  const every = { year: '12 months', month: 'month', once: '' }[plan(v.id).cadence];
  const after = v.discount?.intro ? `${v.discount.intro.months} months` : every === 'month' ? '1 month' : every;
  return (
    <div className="dw-legal">
      <p>
        By clicking <b>{cta}</b>, you authorize The Daily Wire to charge your card today with the amount shown above plus tax
        {every && `, and after ${after}, your subscription will automatically renew every ${every} at ${money2(v.p.full)} USD plus tax`}.{' '}
        {every && (
          <>
            You can <u>cancel</u> any time before the next renewal.{' '}
          </>
        )}
        Fees for unused time are non-refundable.
      </p>
      <p>
        By clicking <b>{cta}</b>, you acknowledge that you have read and agree to The Daily Wire's <u>Terms</u> and <u>Privacy Policy</u>, and Bentkey's <u>Terms</u>, <u>Privacy Policy</u> and <u>Children's Privacy Policy</u> if applicable, and you consent to the use and sharing of your account users' data (children included) to improve services, send third-party offers, and share data with the Bentkey family of brands and marketing partners, as detailed in our privacy notices. To change your consent to our use of your data, see our <u>Privacy Notice</u>.
      </p>
    </div>
  );
}

// ---------- paying with a new card ----------
// Google puts the card it has on file in the button only when adding a payment method, and only if there's room for it.
// Express checkout and phones get the plain G Pay
function Wallets({ apple, google, setup, card, busy, onPay }: { apple: boolean; google: boolean; setup?: boolean; card?: boolean; busy?: boolean; onPay: () => void }) {
  return (
    <div className={cx('dw-wallets', busy && 'is-busy')}>
      {apple && (
        <button type="button" disabled={busy} onClick={onPay} aria-label={setup ? 'Set up Apple Pay' : 'Apple Pay'}>
          {setup && <span>Set up</span>}
          <b>
            <I n="apple" s={setup ? 14 : 18} />
            Pay
          </b>
        </button>
      )}
      {google && (
        <button type="button" disabled={busy} onClick={onPay} aria-label="Google Pay">
          <b>
            <I n="google" s={16} />
            Pay
          </b>
          {card && (
            <>
              <i />
              <em>
                <MasterCard w={18} />
              </em>
              <span className="dw-wallets-n">•••• 6526</span>
            </>
          )}
        </button>
      )}
    </div>
  );
}
const Or = ({ children }: { children: ReactNode }) => (
  <p className="dw-or">
    <span>{children}</span>
  </p>
);
const CardForm = () => (
  <div className="dw-cardform">
    <span className="dw-fi">First Name</span>
    <span className="dw-fi">Last Name</span>
    <span className="dw-fi is-wide is-num">0000 0000 0000 0000</span>
    <span className="dw-fi">
      MM <i>/</i> YYYY
    </span>
    <span className="dw-fi">CVV</span>
    <span className="dw-fi">Zip Code</span>
    <span className="dw-fi is-filled">
      USA <I n="chev" s={16} />
    </span>
  </div>
);

// what “Add payment method” and “Edit” open
export function MethodForm({ device, kind, onBack, onClose }: { device: Device; kind: 'add' | 'edit'; onBack: () => void; onClose: () => void }) {
  const title = kind === 'add' ? 'Add Payment Method' : 'Edit Payment Method';
  return (
    <Popup
      device={device}
      label={title}
      title={title}
      onBack={onBack}
      onClose={onClose}
      className="is-form"
      foot={
        <>
          <Cta label="Save" onGo={onBack} />
          <Secure />
        </>
      }
    >
      <div className="dw-cm-settle">
        <Wallets apple google setup card={device === 'desktop'} onPay={onBack} />
        <Or>or add a card</Or>
        <CardForm />
      </div>
    </Popup>
  );
}

// ---------- 2. pay (no card on file yet) ----------
export function PayStep({ device, v, methods, express, onBack, onClose, onPay, state = 'idle', cta = 'Agree and Continue', busy, done, lines, paid = false }: { device: Device; v: PlanView; methods: Cfg['methods']; express: string; onBack: () => void; onClose: () => void; onPay: () => void; state?: BusyState; cta?: string; busy?: string; done?: string; lines?: Line[]; paid?: boolean }) {
  // the button only shows with the card form open, so it's open once they've paid
  const [open, setOpen] = useState(paid);
  const card = methods.includes('card');
  const apple = methods.includes('apple');
  const google = methods.includes('google');
  const intro = !!v.discount?.intro;
  const yearly = plan(v.id).cadence === 'year' && !intro;
  const badge = v.discount ? ({ text: offerName(v.discount).toUpperCase(), style: 'inverse' } as BadgeOut) : badgesOf(v)[0];
  return (
    <Popup
      device={device}
      label="Complete Your Subscription"
      title="Complete Your Subscription"
      onBack={onBack}
      onClose={onClose}
      className="is-pay"
      foot={
        <>
          {open && <Cta label={cta} onGo={onPay} state={state} busy={busy} done={done} />}
          <Secure />
        </>
      }
    >
      <div className="dw-cm-settle">
        <div className="dw-pcard" data-plan={v.id}>
          <p className="dw-pcard-t">
            <b>{v.title}</b>
            {badge && <Tag b={badge} />}
          </p>
          <p className="dw-pcard-p">
            <span>
              {v.p.big}
              {v.p.per}
              {yearly && ','}
            </span>
            {v.p.was && <s>{yearly ? money(v.p.full) : v.p.was}</s>}
            {yearly && <span>{money(v.p.first)}/year</span>}
            {(intro || plan(v.id).cadence === 'once') && <small>{v.p.billed}</small>}
          </p>
          {v.desc && <p className="dw-pcard-d">{v.desc}</p>}
        </div>
        {(apple || google) && (
          <div className="dw-xpress" data-hl="checkout.methods">
            {express && <span className="dw-xpress-l">{express}</span>}
            <Wallets apple={apple} google={google} busy={state !== 'idle'} onPay={onPay} />
            {card && <Or>{open ? 'or pay with card' : 'or'}</Or>}
          </div>
        )}
        {card && !open && (
          <button type="button" className="dw-withcard" onClick={() => setOpen(true)}>
            <I n="card" s={20} />
            Continue with Card
          </button>
        )}
        {card && open && <CardForm />}
        {!methods.length && <p className="dw-warnline">No payment method is turned on.</p>}
        {lines ? (
          <Lines rows={lines} />
        ) : v.discount ? (
          <p className="dw-applied">
            <span>
              <small>Offer code</small>
              {v.discount.code}
            </span>
            <em>
              <I n="check" s={14} /> {offerName(v.discount)} applied
            </em>
          </p>
        ) : (
          <span className="dw-code-link">Have an offer code?</span>
        )}
        <Terms v={v} cta={cta} />
      </div>
    </Popup>
  );
}

// ---------- 3. paid, then the one-time upgrade offer ----------
export function DoneStep({ device, cfg, bought, higher, target, onTarget, state, onUpgrade, onClose, article }: { device: Device; cfg: Cfg; bought: PlanView; higher: PlanView[]; target?: PlanView; onTarget: (id: PlanId) => void; state: BusyState; onUpgrade: () => void; onClose: () => void; article: boolean }) {
  const due = target ? Math.max(0, Math.round((target.p.first - bought.p.first) * 100) / 100) : 0;
  const words = target ? { discount: target.discount ? offerName(target.discount) : money2(due), plan: target.title, currentPlan: bought.title } : {};
  const billed = (v: PlanView) => (plan(v.id).cadence === 'once' ? 'billed one time' : `${money2(v.p.first)} billed annually`);
  return (
    <Popup
      device={device}
      label="Confirmation"
      onClose={onClose}
      className={cx('is-done', !target && 'is-small')}
      foot={
        target ? (
          <>
            <Cta label={cfg.up.offerCta} state={state} busy={cfg.up.upgrading} done={cfg.up.success} onGo={onUpgrade} />
            <button type="button" className="dw-cm-link" onClick={onClose}>
              {cfg.dismiss}
            </button>
          </>
        ) : (
          <Cta label={article ? 'Start Reading' : 'Start Watching'} onGo={onClose} />
        )
      }
    >
      <div className="dw-cm-settle is-tall">
        <div className="dw-ok">
          <span className="dw-mark">
            <Logo h={41} />
          </span>
          <h2>{cfg.success}</h2>
        </div>
        {target && (
          <>
            <div className="dw-upsell" data-hl="upgrade.offer">
              <div className="dw-upsell-h">
                <h3>{fill(cfg.up.offerHeading, words)}</h3>
                <p>{bought.id === 'reader' ? 'Get more than articles with premium videos, shows, movies, and more.' : 'Get more out of The Daily Wire with additional benefits and premium features.'}</p>
              </div>
              {higher.length > 1 ? (
                <Tiles
                  items={higher.map((v) => ({ id: v.id, title: v.title, was: v.p.was, big: v.p.big, per: v.p.per, cap: billed(v), badges: v.discount ? [{ text: offerName(v.discount).toUpperCase(), style: 'inverse' }] : [] }))}
                  value={target.id}
                  onPick={onTarget}
                  disabled={state !== 'idle'}
                  label="Choose an upgrade"
                />
              ) : (
                <div className="dw-upsell-p" data-plan={target.id}>
                  <p>
                    {target.p.was && <s>{target.p.was}</s>}
                    <b>{target.p.big}</b>
                    {target.p.per && <small>{target.p.per}</small>}
                  </p>
                  <span>{billed(target)}</span>
                </div>
              )}
              <Lines
                rows={[
                  [fill(cfg.up.offerLabel, words), money2(target.p.first)],
                  [fill(cfg.up.credit, words), '-' + money2(bought.p.first), 'credit'],
                  [fill(cfg.up.dueToday, words), money2(due), 'total'],
                ]}
              />
            </div>
            <div className="dw-legal">
              <p>The upgrade starts right away and today’s charge is at the new plan’s price, plus sales tax where it applies. Time left on your {bought.title} plan comes off the total.</p>
            </div>
          </>
        )}
      </div>
    </Popup>
  );
}
