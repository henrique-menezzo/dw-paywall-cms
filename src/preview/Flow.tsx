import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { plan, type OfferCard, type PlanId, type Scope } from '../data';
import { credit, money, money2 } from '../price';
import type { Device, Theme, Viewer } from '../store';
import { behindFor, fill, stepsFor, visiblePlans, type Cfg, type PlanView } from './resolve';

// What the member sees, drawn from the Figma file (DW WIP Q3): the paywall drawer from "[GRWT] Drawer paywall when only
// one plan is available", Payment Details / success / upgrade from "[GRWT] Native Checkout". Only the copy, plans and
// prices come from the CMS; everything else stays as the product has it.
const B = import.meta.env.BASE_URL + 'img/';
const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

export const STAGE = { mobile: { w: 393, h: 852 }, desktop: { w: 1280, h: 800 } };

function I({ n, s = 20 }: { n: 'x' | 'check' | 'check-circle' | 'lock' | 'shield' | 'chev' | 'menu' | 'apple' | 'google' | 'search' | 'play'; s?: number }) {
  const p = { width: s, height: s, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  if (n === 'x') return <svg {...p}><path d="M6 6l12 12M18 6L6 18" /></svg>;
  if (n === 'check') return <svg {...p} strokeWidth={2.4}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
  if (n === 'check-circle') return <svg {...p}><circle cx="12" cy="12" r="10" /><path d="M7.8 12.3l3 3 5.4-6" /></svg>;
  if (n === 'lock') return <svg {...p}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>;
  if (n === 'shield') return <svg {...p}><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></svg>;
  if (n === 'chev') return <svg {...p}><path d="M6 9l6 6 6-6" /></svg>;
  if (n === 'menu') return <svg {...p}><path d="M4 7h16M4 12h16M4 17h16" /></svg>;
  if (n === 'search') return <svg {...p}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>;
  if (n === 'play') return <svg {...p} fill="currentColor" stroke="none"><path d="M8 5.5v13l11-6.5z" /></svg>;
  if (n === 'apple')
    return (
      <svg width={s} height={s} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
        <path d="M16.4 12.6c0-2.4 2-3.6 2.1-3.7-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-1.9-.9-3.2-.8-1.6 0-3.1 1-4 2.4-1.7 3-.4 7.4 1.2 9.8.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.1-.8 1.5 0 1.9.8 3.2.8 1.3 0 2.2-1.2 3-2.4.9-1.4 1.3-2.7 1.3-2.8 0 0-2.5-1-2.5-3.9zM14 5.5c.7-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1 .1 2.1-.6 2.8-1.4z" />
      </svg>
    );
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" aria-hidden>
      <path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.7 3.3-8z" />
      <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.1a11 11 0 0 0 0 9.8z" />
      <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z" />
    </svg>
  );
}

const ThemeCtx = createContext<Theme>('light');

// dark = the black wordmark. On a dark-theme paywall it turns white; the site headers are always dark already.
// plus = the DAILYWIRE+ mark the article sheet uses (no flag, red plus)
function Logo({ dark = true, h = 14, w, plus }: { dark?: boolean; h?: number; w?: number; plus?: boolean }) {
  const theme = useContext(ThemeCtx);
  if (theme === 'dark') dark = false;
  return <img className="dw-logo" src={`${B}dw-${plus ? 'plus' : 'wordmark'}-${dark ? 'dark' : 'light'}.svg`} alt={plus ? 'Daily Wire+' : 'Daily Wire'} style={w ? { width: w, height: 'auto' } : { height: h }} />;
}

// ---------- the page behind ----------
// gate = the end of a members-only article on the site: the text fades out under a red Continue Reading button
type Gate = { anon: boolean; onOpen?: () => void };
function Page({ kind, device, member, children, gate }: { kind: string; device: Device; member: boolean; children?: ReactNode; gate?: Gate }) {
  const m = device === 'mobile';
  const head = m ? (
    <header className="dw-mhead">
      <I n="menu" s={22} />
      <Logo dark={false} h={13} />
      {member ? <span className="dw-ava">S</span> : <span className="dw-signup">SIGN UP</span>}
    </header>
  ) : (
    <header className="dw-dhead">
      <nav>
        <b>News</b>
        <span>Shows &amp; Movies</span>
        <span>All Access</span>
        <span>Shop</span>
        <span>Kids</span>
        <span>DWTV</span>
      </nav>
      <Logo dark={false} h={16} />
      <div className="dw-dhead-r">
        <span>
          <I n="search" s={16} /> Search
        </span>
        {member ? <span className="dw-ava">S</span> : <span className="dw-signup">SIGN UP</span>}
      </div>
    </header>
  );

  let body: ReactNode;
  if (kind === 'article')
    body = (
      <div className="dw-art">
        <p className="dw-kicker">Politics</p>
        <h1>The Senate’s Budget Fight Heads Into Its Final Week</h1>
        <p className="dw-by">By Staff · Dec 9, 2026</p>
        <img src={`${B}vod-article.webp`} alt="" />
        {[96, 100, 92, 98, 64, 100, 88].map((w, i) => (
          <i key={i} style={{ width: `${w}%` }} />
        ))}
      </div>
    );
  else if (kind === 'account') body = null;
  else if (kind === 'home')
    body = (
      <div className="dw-home">
        <div className="dw-home-hero" style={{ backgroundImage: `url(${B}still-bike-lg.webp)` }} />
        <div className="dw-home-row">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} style={{ backgroundImage: `url(${B}${i % 2 ? 'thumb-spy.webp' : 'still-bike.webp'})` }} />
          ))}
        </div>
      </div>
    );
  else
    body = (
      <div className="dw-watch">
        <div className="dw-video" style={{ backgroundImage: `url(${B}still-bike-lg.webp)` }}>
          <span className="dw-play">
            <I n="play" s={m ? 22 : 28} />
          </span>
        </div>
        <h2>{kind === 'movie' ? 'Am I Racist?' : kind === 'show' ? 'The Ben Shapiro Show · Mailbag' : 'Ep. 1989 · The Ben Shapiro Show'}</h2>
        <p>{kind === 'show' ? 'Send Ben your question and he may answer it on the show.' : 'Jun 21, 2024 · Members only'}</p>
      </div>
    );

  return (
    <div className={cx('dw-page', `is-${kind}`, m ? 'is-m' : 'is-d')}>
      {head}
      {kind === 'account' ? children : body}
      {gate && kind === 'article' && (
        <div className="dw-gate">
          <div className="dw-gate-fade" />
          <div className="dw-gate-body">
            <button type="button" className="dw-gate-cta" onClick={gate.onOpen}>
              Continue Reading
            </button>
            {gate.anon && (
              <p className="dw-gate-login">
                Already have an account? <u>Log In</u>
              </p>
            )}
          </div>
        </div>
      )}
      {kind !== 'account' && children}
    </div>
  );
}

// ---------- pieces ----------
function Badges({ v, center }: { v: PlanView; center?: boolean }) {
  const out: ReactNode[] = [];
  if (v.badge.style !== 'none' && v.badge.text) out.push(<em key="b" className={`dw-badge is-${v.badge.style}`}>{v.badge.text}</em>);
  if (v.discountBadge && v.discount) out.push(<em key="d" className="dw-badge is-inverse">{v.discount.pct}% OFF</em>);
  if (!out.length) return null;
  return <span className={cx('dw-badges', center && 'is-center')}>{out}</span>;
}

function Price({ v, size = 'md' }: { v: PlanView; size?: 'md' | 'lg' }) {
  return (
    <span className={cx('dw-price', `is-${size}`)}>
      {v.p.was && <s>{v.p.was}</s>}
      <b>{v.p.big}</b>
      {v.p.per && <small>{v.p.per}</small>}
    </span>
  );
}

function Card({ v, on, onPick, m, solo }: { v: PlanView; on: boolean; onPick: () => void; m: boolean; solo: boolean }) {
  return (
    <button type="button" className={cx('dw-card', on && 'is-on', solo && 'is-solo')} onClick={onPick} role="radio" aria-checked={on}>
      {m || solo ? (
        <>
          <Badges v={v} center />
          <b className="dw-card-name">{v.title}</b>
          <Price v={v} size="lg" />
          <span className="dw-billed">{v.p.billed}</span>
          {!solo && v.desc && <span className="dw-desc">{v.desc}</span>}
        </>
      ) : (
        <>
          <Badges v={v} center />
          <b className="dw-card-name">{v.title}</b>
          <Price v={v} />
          <span className="dw-billed">{v.p.billed}</span>
          {v.desc && <span className="dw-desc">{v.desc}</span>}
        </>
      )}
    </button>
  );
}

function Surface({ device, kind, children, onClose, top, className }: { device: Device; kind: 'drawer' | 'modal'; children: ReactNode; onClose?: () => void; top?: ReactNode; className?: string }) {
  return (
    <div className="dw-layer">
      <div className="dw-dim" />
      <div className={cx('dw-surface', `is-${kind}`, device === 'mobile' ? 'is-m' : 'is-d', className)}>
        {(top || onClose) && (
          <div className={cx('dw-surface-top', !top && 'is-bare')}>
            {top ?? <span />}
            {onClose && (
              <button type="button" className="dw-x" onClick={onClose} aria-label="Close">
                <I n="x" s={22} />
              </button>
            )}
          </div>
        )}
        <div className="dw-surface-body">{children}</div>
      </div>
    </div>
  );
}

// The article sheet, as the site builds it (MembersOnlyGateStepTwo): comes up from the bottom with a bar on top.
// Phone: nearly full height, everything stacked. Desktop: title on the left, plans in a row with the button under them.
function Sheet({ device, title, sub, plans, chosen, onPick, cta, onCta, onClose, anon }: { device: Device; title: string; sub: string; plans: PlanView[]; chosen: PlanId; onPick: (id: PlanId) => void; cta: string; onCta: () => void; onClose: () => void; anon: boolean }) {
  const m = device === 'mobile';
  return (
    <div className="dw-layer is-sheet">
      <div className="dw-dim" />
      <div className={cx('dw-sheet', m ? 'is-m' : 'is-d')} role="dialog" aria-modal style={{ ['--n' as string]: plans.length }}>
        <div className="dw-sheet-head">
          <span>
            {anon && (
              <>
                Already a member? <u>Log in</u>
              </>
            )}
          </span>
          <button type="button" className="dw-sheet-x" onClick={onClose} aria-label="Close">
            <I n="x" s={m ? 22 : 20} />
          </button>
        </div>
        <div className="dw-sheet-body">
          <div className="dw-sheet-hero">
            <Logo plus w={m ? 96 : 86} />
            <h2>{title}</h2>
            {sub && <p>{sub}</p>}
          </div>
          <div className="dw-sheet-col">
            <div className="dw-sheet-plans" role="radiogroup">
              {plans.map((v) => (
                <button key={v.id} type="button" role="radio" aria-checked={v.id === chosen} className={cx('dw-scard', v.id === chosen && 'is-on')} onClick={() => onPick(v.id)}>
                  {((v.badge.style !== 'none' && v.badge.text) || (v.discountBadge && v.discount)) && (
                    <span className="dw-sbadges">
                      {v.badge.style !== 'none' && v.badge.text && <em className={cx('dw-sbadge', v.badge.style === 'red' && 'is-red')}>{v.badge.text}</em>}
                      {v.discountBadge && v.discount && <em className="dw-sbadge">{v.discount.pct}% OFF</em>}
                    </span>
                  )}
                  <strong>{v.title}</strong>
                  <span className="dw-sprice">
                    {v.p.was && <s>{v.p.was}</s>}
                    <b>{v.p.big}</b>
                    {v.p.per && <small>{v.p.per === '/mo' ? '/month' : v.p.per}</small>}
                  </span>
                  <span className="dw-sbill">{v.p.billed}</span>
                  {v.desc && <span className="dw-sdesc">{v.desc}</span>}
                </button>
              ))}
            </div>
            <button type="button" className="dw-sheet-cta" onClick={onCta}>
              {cta}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// The native checkout modal's plan step, as the site builds it (checkoutModal + planSelectorStep + checkoutPlanTile).
// Desktop: a 587px box in the middle. Phone: it comes up from the bottom and takes 90% of the screen.
function PlanModal({ device, title, sub, plans, chosen, onPick, cta, onCta, onClose, link, saved }: { device: Device; title: string; sub: string; plans: PlanView[]; chosen: PlanId; onPick: (id: PlanId) => void; cta: string; onCta: () => void; onClose: () => void; link: string; saved?: boolean }) {
  const m = device === 'mobile';
  const variant = (st: string) => (st === 'red' ? 'is-brand' : st === 'default' ? 'is-neutral' : 'is-inverse');
  return (
    <div className="dw-layer">
      <div className="dw-dim" />
      <div className={cx('dw-cm', m ? 'is-m' : 'is-d')} role="dialog" aria-modal aria-label="Choose Your Plan">
        {/* the site shows the signed-in account here, masked */}
        <div className="dw-cm-top">
          <span>jan***oe@gmail.com</span>
        </div>
        <button type="button" className="dw-cm-x" onClick={onClose} aria-label="Close">
          <I n="x" s={16} />
        </button>
        <div className="dw-cm-scroll">
          <div className="dw-cm-mid">
            <div className="dw-cm-logo">
              <Logo w={140} />
            </div>
            <div className="dw-cm-head">
              <h2>{title}</h2>
              {sub && <p>{sub}</p>}
            </div>
            <div className={cx('dw-tiles', plans.length > 1 && 'is-left', plans.length > 2 && 'is-compact')} role="radiogroup" aria-label="Choose a plan">
              {plans.map((v) => (
                <button key={v.id} type="button" role="radio" aria-checked={v.id === chosen} className={cx('dw-tile', v.id === chosen && 'is-on')} onClick={() => onPick(v.id)}>
                  {((v.badge.style !== 'none' && v.badge.text) || (v.discountBadge && v.discount)) && (
                    <span className="dw-tile-badges">
                      {v.badge.style !== 'none' && v.badge.text && <em className={cx('dw-tbadge', variant(v.badge.style))}>{v.badge.text}</em>}
                      {v.discountBadge && v.discount && <em className="dw-tbadge is-inverse">{v.discount.pct}% OFF</em>}
                    </span>
                  )}
                  <span className="dw-tile-title">{v.title}</span>
                  <span className="dw-tile-price">
                    {v.p.was && <s>{v.p.was}</s>}
                    <b>{v.p.big}</b>
                    {v.p.per && <small>{v.p.per}</small>}
                  </span>
                  {v.p.billed && plan(v.id).cadence !== 'month' && <span className="dw-tile-cap">{v.p.billed}</span>}
                  {v.desc && <span className="dw-tile-ben">{v.desc}</span>}
                </button>
              ))}
            </div>
            {saved && <SavedCard v={plans.find((p) => p.id === chosen)!} />}
          </div>
        </div>
        <div className="dw-cm-bottom">
          <button type="button" className="dw-cm-cta" onClick={onCta}>
            {saved ? 'Agree and continue' : cta}
          </button>
          {saved && (
            <p className="dw-safe">
              <I n="shield" s={15} /> Secure and Encrypted
            </p>
          )}
          {link && (
            <button type="button" className="dw-cm-link" onClick={onClose}>
              {link}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// Someone with a card on file pays right under the plans. The site fixes these texts, so the CMS doesn't edit them.
function SavedCard({ v }: { v: PlanView }) {
  const every = { year: '12 months', month: 'month', once: '' }[plan(v.id).cadence];
  return (
    <>
      <div className="dw-method is-saved">
        <p>
          <b>Payment method</b>
          <span>Add payment method</span>
        </p>
        <div className="dw-saved">
          <svg width="28" height="18" viewBox="0 0 28 18" aria-hidden>
            <circle cx="9" cy="9" r="9" fill="#eb001b" />
            <circle cx="19" cy="9" r="9" fill="#f79e1b" />
            <path d="M14 1.52a9 9 0 0 1 0 14.96 9 9 0 0 1 0-14.96z" fill="#ff5f00" />
          </svg>
          <span>MasterCard •••• 6526 (11/29)</span>
          <u>Edit</u>
          <i className="dw-radio" />
        </div>
      </div>
      <p className="dw-code-link">
        <u>Have an offer code?</u>
      </p>
      <p className="dw-legal">
        By clicking <b>Agree and Continue</b>, you authorize The Daily Wire to charge your card today with the amount shown above plus tax
        {every && `, and after ${every === 'month' ? '1 month' : every}, your subscription will automatically renew every ${every} at ${money2(v.p.full)} USD plus tax`}. {every && 'You can cancel any time before the next renewal. '}Fees for unused time are non-refundable.
      </p>
    </>
  );
}

function Lines({ rows }: { rows: [string, string, 'credit' | 'total' | ''][] }) {
  return (
    <div className="dw-lines">
      {rows.map(([a, b, k], i) => (
        <p key={i} className={cx(k && `is-${k}`)}>
          <span>{a}</span>
          <span>{b}</span>
        </p>
      ))}
    </div>
  );
}

function Busy({ label, state, busy, done, onGo, wide = true }: { label: string; state: 'idle' | 'busy' | 'done'; busy: string; done: string; onGo: () => void; wide?: boolean }) {
  return (
    <button type="button" className={cx('dw-cta', wide && 'is-wide', state === 'done' && 'is-done')} onClick={onGo} disabled={state !== 'idle'}>
      {state === 'busy' ? (
        <>
          <i className="dw-spin" />
          {busy}
        </>
      ) : state === 'done' ? (
        <>
          <I n="check-circle" s={18} />
          {done}
        </>
      ) : (
        label
      )}
    </button>
  );
}

// ---------- the flow ----------
export type FlowProps = {
  cfg: Cfg;
  scope: Scope;
  viewer: Viewer;
  cur: PlanId;
  device: Device;
  step: number;
  onStep: (n: number) => void;
  offers: OfferCard[];
};

export function Flow({ cfg, scope, viewer, cur, device, step, onStep, offers }: FlowProps) {
  const m = device === 'mobile';
  const member = viewer === 'member';
  const saved = viewer === 'saved';
  const steps = stepsFor(scope, cfg, viewer);
  const name = steps[Math.min(step, steps.length - 1)];
  const shown = visiblePlans(cfg, viewer, cur);
  const curView = cfg.plans.find((p) => p.id === cur);
  const curTitle = curView?.title ?? plan(cur).name;

  const first = (cfg.preselect && shown.find((p) => p.id === cfg.preselect)?.id) || shown[0]?.id;
  const [pick, setPick] = useState<PlanId | undefined>(first);
  const key = shown.map((p) => p.id).join() + cfg.preselect;
  useEffect(() => setPick(first), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const chosen = shown.find((p) => p.id === pick) ?? shown[0];

  // after checkout: the plans above the one just bought
  const higher = chosen ? cfg.plans.filter((p) => plan(p.id).rank > plan(chosen.id).rank) : [];
  const [target, setTarget] = useState<PlanId | undefined>(higher[0]?.id);
  useEffect(() => setTarget(higher[0]?.id), [chosen?.id, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const tgt = higher.find((p) => p.id === target) ?? higher[0];

  const [closed, setClosed] = useState(false);
  useEffect(() => setClosed(false), [step, scope]);
  const [up, setUp] = useState<'idle' | 'busy' | 'done'>('idle');
  useEffect(() => setUp(name === 'Done' ? 'done' : 'idle'), [name, step]);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const runUpgrade = (after?: () => void) => {
    setUp('busy');
    timers.current.push(window.setTimeout(() => setUp('done'), 1100));
    if (after) timers.current.push(window.setTimeout(after, 1900));
  };

  const behind = behindFor(scope);
  const anon = viewer === 'new';
  const gate: Gate | undefined = scope === 'article' ? { anon, onOpen: () => setClosed(false) } : undefined;
  const pageBehind = behind === 'account' ? 'home' : behind;

  // ---- Manage Membership: the offer card on the account page
  const accountPage = (content: ReactNode) => (
    <Page kind="account" device={device} member>
      <div className="dw-acct">
        {!m && (
          <aside>
            <b>Account</b>
            <span className="is-on">Manage Membership</span>
            <span>Profile</span>
            <span>Payment</span>
            <span>Preferences</span>
          </aside>
        )}
        <div className="dw-acct-main">{content}</div>
      </div>
    </Page>
  );

  if (name === 'Offer card') {
    const cards = offers.filter((o) => o.on && o.sourcePlans.includes(cur));
    const mmDisc = (o: OfferCard) => cfg.plans.find((p) => p.id === o.targetPlan)?.discount;
    return accountPage(
      <>
        <h1>Manage Membership</h1>
        <div className="dw-myplan">
          <span>Your plan</span>
          <b>{plan(cur).name}</b>
          <small>
            {money(plan(cur).price)}/{plan(cur).cadence === 'month' ? 'month' : 'year'} · Renews Jan 3, 2027
          </small>
        </div>
        {cards.length === 0 && <p className="dw-acct-none">No offer card for {plan(cur).name} members.</p>}
        {cards.map((o) => {
          const d = mmDisc(o);
          return (
            <article key={o.id} className="dw-offer">
              <div className="dw-offer-img">
                {o.image ? <img src={o.image.startsWith('img/') ? B + o.image.slice(4) : o.image} alt={o.alt} /> : <span className="dw-offer-noimg">No image</span>}
              </div>
              <div className="dw-offer-text">
                <span className="dw-badges">
                  {o.badge.show && o.badge.text && <em className={`dw-badge is-${o.badge.style}`}>{o.badge.text}</em>}
                  {o.discountBadge && d && <em className="dw-badge is-red">{d.pct}% OFF</em>}
                </span>
                <h3>{o.headline || 'Headline'}</h3>
                <p>{o.details}</p>
                <button type="button" className="dw-cta" onClick={() => onStep(step + 1)}>
                  {o.cta || 'Upgrade'}
                </button>
              </div>
            </article>
          );
        })}
      </>,
    );
  }

  if (name === 'Profile') {
    return accountPage(
      <>
        <h1>Manage Membership</h1>
        <div className="dw-myplan">
          <span>Your plan</span>
          <b>{plan(cur).name}</b>
          <small>Renews Jan 3, 2027</small>
        </div>
        <h2 className="dw-acct-h2">Change plan</h2>
        <div className="dw-plist">
          {cfg.plans.map((v) => (
            <div key={v.id} className={cx('dw-prow', v.id === cur && 'is-cur')}>
              <div>
                <b>{v.title}</b>
                <Badges v={v} />
                <span className="dw-billed">{v.p.billed}</span>
              </div>
              <Price v={v} />
              {v.id === cur ? <span className="dw-cur">Current plan</span> : <span className="dw-switch">{plan(v.id).rank > plan(cur).rank ? 'Upgrade' : 'Switch'}</span>}
            </div>
          ))}
          {cfg.plans.length === 0 && <p className="dw-acct-none">No plans on Profile.</p>}
        </div>
      </>,
    );
  }

  if (!chosen) {
    return (
      <Page kind={pageBehind} device={device} member={!anon} gate={gate}>
        <div className="dw-note">
          <b>Nothing to upgrade to</b>
          <span>
            {member ? `No plan here is above ${plan(cur).name}, so this member doesn’t see a paywall.` : 'This entry point shows no plans.'}
          </span>
        </div>
      </Page>
    );
  }

  const solo = shown.length === 1;
  const ctaLabel = chosen.cta || cfg.cta;
  const loginBar = anon ? (
    <span className="dw-login">
      Already a member? <u>Log in</u>
    </span>
  ) : undefined;

  const opening = name === 'Paywall' || (name === 'Checkout' && step === 0);
  if (closed && opening)
    return (
      <Page kind={pageBehind} device={device} member={!anon} gate={gate}>
        {!gate && (
          <button type="button" className="dw-reopen" onClick={() => setClosed(false)}>
            Paywall closed · Show again
          </button>
        )}
      </Page>
    );

  // ---- 1. paywall: the pop-up, or the drawer. The article has its own drawer
  if (name === 'Paywall') {
    const title = member && cfg.upgradeTitle ? cfg.upgradeTitle : cfg.title;
    if (cfg.layout === 'drawer' && scope === 'article')
      return (
        <Page kind={pageBehind} device={device} member={!anon} gate={gate}>
          <Sheet device={device} title={title} sub={cfg.subtitle} plans={shown} chosen={chosen.id} onPick={setPick} cta={ctaLabel} onCta={() => onStep(step + 1)} onClose={() => setClosed(true)} anon={anon} />
        </Page>
      );
    if (cfg.layout === 'modal')
      return (
        <Page kind={pageBehind} device={device} member={!anon} gate={gate}>
          {/* members don't get the free-member link on the site's modal */}
          <PlanModal device={device} title={title} sub={member ? '' : cfg.subtitle} plans={shown} chosen={chosen.id} onPick={setPick} cta={ctaLabel} onCta={() => onStep(step + 1)} onClose={() => setClosed(true)} link={anon ? cfg.freeMember : ''} />
        </Page>
      );
    return (
      <Page kind={pageBehind} device={device} member={!anon} gate={gate}>
        <Surface device={device} kind="drawer" top={loginBar} onClose={() => setClosed(true)}>
          <div className={cx('dw-pw', solo && 'is-solo', m ? 'is-m' : 'is-d', `n${shown.length}`)}>
            <Logo h={m ? 13 : 14} />
            <h2 className="dw-title">{title}</h2>
            {solo && chosen.desc && <p className="dw-sub">{chosen.desc}</p>}
            <div className="dw-cards" role="radiogroup">
              {shown.map((v) => (
                <Card key={v.id} v={v} on={v.id === chosen.id} onPick={() => setPick(v.id)} m={m} solo={solo} />
              ))}
            </div>
            <button type="button" className="dw-cta is-wide" onClick={() => onStep(step + 1)}>
              {ctaLabel}
            </button>
            <button type="button" className="dw-link" onClick={() => setClosed(true)}>
              {member ? cfg.dismiss : cfg.freeMember}
            </button>
            {cfg.subtitle && <p className="dw-small">{cfg.subtitle}</p>}
          </div>
        </Surface>
      </Page>
    );
  }

  const summary = (v: PlanView) => (
    <div className="dw-sum">
      <span className="dw-sum-top">
        <b>{v.title}</b>
        {v.discount && <em className="dw-badge is-inverse">Save {v.discount.pct}%</em>}
      </span>
      <span className="dw-sum-price">
        {v.p.big}
        {v.p.per}
        {v.p.was && (
          <>
            , <s>{money(v.p.full)}</s> {money(v.p.first)}
          </>
        )}
        {!v.p.was && plan(v.id).cadence === 'year' && <>, {money(v.p.first)}/year</>}
      </span>
      <span className="dw-sum-sub">{v.desc}</span>
    </div>
  );

  // ---- 2. new subscriber pays
  if (name === 'Checkout' && saved)
    return (
      <Page kind={pageBehind} device={device} member gate={gate}>
        <PlanModal saved device={device} title={cfg.title} sub={cfg.subtitle} plans={shown} chosen={chosen.id} onPick={setPick} cta="" onCta={() => onStep(step + 1)} onClose={() => (step === 0 ? setClosed(true) : onStep(0))} link="" />
      </Page>
    );
  if (name === 'Checkout') {
    const card = cfg.methods.includes('card');
    const express = cfg.methods.filter((x) => x !== 'card');
    return (
      <Page kind={pageBehind} device={device} member={!anon} gate={gate}>
        <Surface device={device} kind="modal" onClose={() => onStep(0)}>
          <div className="dw-pay">
            <h2 className="dw-h">Payment Details</h2>
            {summary(chosen)}
            {express.length > 0 && (
              <div className="dw-express">
                <p className="dw-rule">
                  <span>{cfg.express}</span>
                </p>
                <div className="dw-express-btns">
                  {express.includes('apple') && (
                    <span className="dw-xbtn">
                      <I n="apple" s={18} /> Pay
                    </span>
                  )}
                  {express.includes('google') && (
                    <span className="dw-xbtn">
                      <I n="google" s={17} /> Pay
                    </span>
                  )}
                </div>
              </div>
            )}
            {card && (
              <>
                {express.length > 0 && (
                  <p className="dw-rule">
                    <span>or pay with card</span>
                  </p>
                )}
                <div className="dw-form">
                  <span className="dw-in is-wide">Card Number</span>
                  <span className="dw-in">MM/YY</span>
                  <span className="dw-in">CVC</span>
                  <span className="dw-in">
                    Country <I n="chev" s={16} />
                  </span>
                  <span className="dw-in">Zip Code</span>
                </div>
              </>
            )}
            {!card && express.length === 0 && <p className="dw-warnline">No payment method is turned on.</p>}
            <div className={cx('dw-in is-wide is-code', chosen.discount && 'is-applied')}>
              {chosen.discount ? (
                <>
                  <span>
                    <small>Offer Code</small>
                    {chosen.discount.code}
                  </span>
                  <em>
                    <I n="check" s={14} /> {chosen.discount.pct}% off applied
                  </em>
                </>
              ) : (
                'Offer Code (optional)'
              )}
            </div>
            {card && (
              <button type="button" className="dw-cta is-wide" onClick={() => onStep(step + 1)}>
                CONFIRM PAYMENT
              </button>
            )}
            <p className="dw-safe">
              <I n="shield" s={15} /> Secure and Encrypted
            </p>
          </div>
        </Surface>
      </Page>
    );
  }

  // ---- 3/4. new subscriber: success, then the one-time upgrade offer
  if (name === 'Success' || name === 'Upgrade') {
    const due = tgt ? Math.max(0, Math.round((tgt.p.first - chosen.p.first) * 100) / 100) : 0;
    const t = tgt ? { discount: tgt.discount ? `${tgt.discount.pct}% off` : money2(due), plan: tgt.title, currentPlan: chosen.title } : {};
    return (
      <Page kind={pageBehind} device={device} member gate={gate}>
        <Surface device={device} kind="modal" onClose={() => onStep(0)}>
          <div className="dw-done">
            <span className="dw-done-ico">
              <I n="check-circle" s={44} />
            </span>
            <h2 className="dw-h">{cfg.success}</h2>
            {!tgt && <p className="dw-sub">{chosen.title} · {chosen.p.billed}</p>}
            {tgt && (
              <div className="dw-last">
                <h3>{fill(cfg.up.offerHeading, t)}</h3>
                <div className={cx('dw-offers', higher.length > 1 && 'is-2')}>
                  {higher.map((v) => (
                    <button key={v.id} type="button" className={cx('dw-ocard', v.id === tgt.id && 'is-on')} onClick={() => setTarget(v.id)} disabled={name === 'Upgrade'}>
                      {v.discount && <em className="dw-badge is-inverse">{v.discount.pct}% OFF</em>}
                      <small>{fill(cfg.up.offerLabel, { ...t, plan: v.title })}</small>
                      <Price v={v} size="lg" />
                      <span className="dw-billed">{money(v.p.first)} billed {plan(v.id).cadence === 'once' ? 'one time' : 'annually'}</span>
                    </button>
                  ))}
                </div>
                <Lines
                  rows={[
                    [tgt.title, money2(tgt.p.first), ''],
                    [fill(cfg.up.credit, t), '-' + money2(chosen.p.first), 'credit'],
                    [cfg.up.dueToday, money2(due), 'total'],
                  ]}
                />
              </div>
            )}
            {tgt && (
              <>
                <Busy
                  label={`${cfg.up.offerCta} · ${money2(due)}`}
                  state={name === 'Upgrade' ? up : 'idle'}
                  busy={cfg.up.upgrading}
                  done={cfg.up.success}
                  onGo={() => (name === 'Upgrade' ? runUpgrade() : (onStep(step + 1), timers.current.push(window.setTimeout(() => runUpgrade(), 60))))}
                />
                <button type="button" className="dw-link" onClick={() => onStep(0)}>
                  {cfg.dismiss}
                </button>
              </>
            )}
          </div>
        </Surface>
      </Page>
    );
  }

  // ---- member upgrade: confirm, then done
  const cr = credit(cur);
  const due = Math.max(0, Math.round((chosen.p.first - cr) * 100) / 100);
  const t = { discount: chosen.discount ? `${chosen.discount.pct}% off` : money2(due), plan: chosen.title, currentPlan: curTitle };
  return (
    <Page kind={behind === 'account' ? 'account' : behind} device={device} member>
      {behind === 'account' && <div className="dw-acct-ghost" />}
      <Surface device={device} kind="modal" onClose={() => onStep(scope === 'manageMembershipOffer' ? 0 : 0)}>
        <div className="dw-pay is-up">
          <Logo h={13} />
          <h2 className="dw-h">{cfg.upgradeTitle || cfg.title}</h2>
          {shown.length > 1 ? (
            <div className="dw-cards is-mini" role="radiogroup">
              {shown.map((v) => (
                <Card key={v.id} v={v} on={v.id === chosen.id} onPick={() => name === 'Confirm' && setPick(v.id)} m={false} solo={false} />
              ))}
            </div>
          ) : (
            summary(chosen)
          )}
          <div className="dw-method">
            <p>
              <b>Payment method</b>
            </p>
            <div className="dw-saved">
              <span className="dw-visa">VISA</span>
              <span>Visa •••• 1932</span>
              <i className="dw-radio" />
            </div>
          </div>
          <Lines
            rows={[
              [chosen.title, money2(chosen.p.first), ''],
              [fill(cfg.up.credit, t), '-' + money2(cr), 'credit'],
              [cfg.up.dueToday, money2(due), 'total'],
            ]}
          />
          <Busy label={`${cfg.up.cta.toUpperCase()} - ${money2(due)}`} state={up} busy={cfg.up.upgrading} done={cfg.up.success} onGo={() => runUpgrade(() => onStep(steps.indexOf('Done')))} />
          <p className="dw-safe">
            <I n="shield" s={15} /> Secure and Encrypted
          </p>
        </div>
      </Surface>
    </Page>
  );
}

// ---------- the stage: the page at its real size, scaled to the box ----------
export function Stage({ device, theme = 'light', children, fit = 'width', max }: { device: Device; theme?: Theme; children: ReactNode; fit?: 'width' | 'contain'; max?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(0.4);
  const { w, h } = STAGE[device];
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const bw = el.clientWidth;
      const bh = el.clientHeight;
      let s = bw / w;
      if (fit === 'contain' && bh) s = Math.min(s, bh / h);
      if (max) s = Math.min(s, max);
      setK(s);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [w, h, fit, max]);
  const style = useMemo(() => ({ width: w, height: h, transform: `scale(${k})` }), [w, h, k]);
  return (
    <div className={cx('pv-box', `is-${device}`, fit === 'contain' && 'is-contain')} ref={box} style={fit === 'width' ? { height: h * k } : undefined}>
      <div className="pv-scaler" style={{ width: w * k, height: h * k }}>
        <div className={cx('pv-stage', theme === 'dark' && 'is-dark')} style={style}>
          <ThemeCtx.Provider value={theme}>{children}</ThemeCtx.Provider>
        </div>
      </div>
    </div>
  );
}
