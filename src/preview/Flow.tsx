import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { offerFor, offerName, plan, type OfferCard, type PlanId, type Scope } from '../data';
import { credit, money, money2 } from '../price';
import { hasCard, isMember, type Device, type Theme, type Viewer } from '../store';
import { behindFor, fill, forMember, opensOn, stepsFor, visiblePlans, type Cfg, type PlanView } from './resolve';
import { B, I, Logo, ThemeCtx, cx } from './bits';
import { DoneStep, ExpressStep, MethodForm, PayStep, PlanStep, type Line } from './Checkout';
import { SignUp } from './SignUp';

// What people see on the web. The checkout pop-up is in Checkout.tsx. Here: the page behind it, the old drawer
// (Figma "[GRWT] Drawer paywall"), the article drawer, and Manage Membership.
export const STAGE = { mobile: { w: 393, h: 852 }, desktop: { w: 1280, h: 800 } };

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
        <span>News</span>
        <span>Shows &amp; Movies</span>
        <span>All Access</span>
        <span>
          Shop <I n="chev" s={16} />
        </span>
      </nav>
      <Logo dark={false} w={140} />
      <div className="dw-dhead-r">
        <span>
          <I n="download" s={20} /> Download App
        </span>
        <span>
          <I n="search" s={20} /> Search
        </span>
        {member && <span className="dw-ava">DW</span>}
        <span className="dw-signup">{member ? 'UPGRADE' : 'SIGN UP'}</span>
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
  else if (kind === 'movie')
    body = (
      <div className="dw-film" style={{ backgroundImage: `url(${B}rhf-hero.webp)` }}>
        <div className="dw-film-in">
          <p>A Daily Wire Original Film</p>
          <img src={`${B}rhf-title.webp`} alt="Run Hide Fight: Infidels" />
          <p>
            2hr 12min <i>•</i> TV-MA
          </p>
          <div className="dw-film-do">
            <b>
              <I n="lock" s={18} /> Get Access
            </b>
            <span>
              <I n="film" s={20} /> Trailer
            </span>
            <span>
              <I n="bookmark" s={20} /> Save
            </span>
            <span>
              <I n="share" s={20} /> Share
            </span>
          </div>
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
        <h2>{kind === 'show' ? 'The Ben Shapiro Show · Mailbag' : 'Ep. 1989 · The Ben Shapiro Show'}</h2>
        <p>{kind === 'show' ? 'Send Ben your question and he may answer it on the show.' : 'Jun 21, 2024 · Members only'}</p>
      </div>
    );

  return (
    <div className={cx('dw-page', `is-${kind}`, m ? 'is-m' : 'is-d')}>
      {kind === 'movie' && !m && (
        <div className="dw-sale">
          <img src={`${B}sale.webp`} alt="Christmas Sale, 40% off" />
          <b>
            Join Now <I n="arrow" s={24} />
          </b>
        </div>
      )}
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
  if (v.discountBadge && v.discount) out.push(<em key="d" className="dw-badge is-inverse">{offerName(v.discount).toUpperCase()}</em>);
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
    <button type="button" data-plan={v.id} className={cx('dw-card', on && 'is-on', solo && 'is-solo')} onClick={onPick} role="radio" aria-checked={on}>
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

function Drawer({ device, children, onClose, top }: { device: Device; children: ReactNode; onClose: () => void; top?: ReactNode }) {
  return (
    <div className="dw-layer">
      <div className="dw-dim" />
      <div className={cx('dw-surface is-drawer', device === 'mobile' ? 'is-m' : 'is-d')}>
        <div className={cx('dw-surface-top', !top && 'is-bare')}>
          {top ?? <span />}
          <button type="button" className="dw-x" onClick={onClose} aria-label="Close">
            <I n="x" s={22} />
          </button>
        </div>
        <div className="dw-surface-body">{children}</div>
      </div>
    </div>
  );
}

// The split drawer, as the site builds it for articles (MembersOnlyGateStepTwo): comes up from the bottom with a bar on top.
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
                <button key={v.id} type="button" role="radio" data-plan={v.id} aria-checked={v.id === chosen} className={cx('dw-scard', v.id === chosen && 'is-on')} onClick={() => onPick(v.id)}>
                  {((v.badge.style !== 'none' && v.badge.text) || (v.discountBadge && v.discount)) && (
                    <span className="dw-sbadges">
                      {v.badge.style !== 'none' && v.badge.text && <em className={cx('dw-sbadge', v.badge.style === 'red' && 'is-red')}>{v.badge.text}</em>}
                      {v.discountBadge && v.discount && <em className="dw-sbadge">{offerName(v.discount).toUpperCase()}</em>}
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
              <span>{cta}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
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
  // looking at the text of the offer after checkout: whoever buys the top plan never gets one
  offerText?: boolean;
};

export function Flow({ cfg, scope, viewer, cur, device, step, onStep, offers, offerText }: FlowProps) {
  const m = device === 'mobile';
  const member = isMember(viewer);
  const card = hasCard(viewer);
  const steps = stepsFor(scope, cfg, viewer);
  const at = Math.min(step, steps.length - 1);
  const name = steps[at];
  // someone without an account has one as soon as they sign up
  const signed = viewer !== 'anon' || at > steps.indexOf('Sign up');
  // where the flow starts over: the plans, or the offer card on Manage Membership
  const start = viewer === 'anon' ? steps.indexOf('Paywall') : 0;
  const shown = visiblePlans(cfg, viewer, cur);
  const curView = cfg.plans.find((p) => p.id === cur);
  const curTitle = curView?.title ?? plan(cur).name;

  const first = opensOn(cfg, shown);
  const [pick, setPick] = useState<PlanId | undefined>(first);
  const key = shown.map((p) => p.id).join() + cfg.preselect;
  useEffect(() => setPick(first), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  // whoever just paid is a member now, so what comes next is an upgrade, at the upgrade price
  const above = (x?: PlanView) => (x ? visiblePlans(cfg, 'member', x.id) : []);
  const picked = shown.find((p) => p.id === pick) ?? shown[0];
  const chosen = offerText && name === 'Success' && !above(picked).length ? (shown.find((p) => above(p).length) ?? picked) : picked;

  // after checkout: the plans above the one just bought
  const higher = above(chosen);
  const [target, setTarget] = useState<PlanId | undefined>(higher[0]?.id);
  useEffect(() => setTarget(higher[0]?.id), [chosen?.id, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const tgt = higher.find((p) => p.id === target) ?? higher[0];

  const [closed, setClosed] = useState(false);
  useEffect(() => setClosed(false), [step, scope, viewer]);
  const [up, setUp] = useState<'idle' | 'busy' | 'done'>('idle');
  useEffect(() => setUp(member && name === 'Success' ? 'done' : 'idle'), [name, step, member]);
  // the card form: opened to add one, or to edit the one on file
  const [form, setForm] = useState<'add' | 'edit'>('add');
  useEffect(() => {
    if (name !== 'Add card') setForm('add');
  }, [name]);
  const openForm = (kind: 'add' | 'edit') => {
    onStep(steps.indexOf('Add card'));
    setForm(kind);
  };
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const runUpgrade = (after?: () => void) => {
    setUp('busy');
    timers.current.push(window.setTimeout(() => setUp('done'), 1100));
    if (after) timers.current.push(window.setTimeout(after, 1900));
  };

  const behind = behindFor(scope);
  const gate: Gate | undefined = scope === 'article' ? { anon: !signed, onOpen: () => setClosed(false) } : undefined;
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
          const d = offerFor(o.targetPlan, cur);
          return (
            <article key={o.id} data-offer={o.id} className="dw-offer">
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
          {cfg.plans.map((x) => forMember(x, cur)).map((v) => (
            <div key={v.id} data-plan={v.id} className={cx('dw-prow', v.id === cur && 'is-cur')}>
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
      <Page kind={pageBehind} device={device} member={signed} gate={gate}>
        <div className="dw-note">
          <b>Nothing to upgrade to</b>
          <span>
            {member ? `No plan here is above ${plan(cur).name}, so this member doesn’t see a paywall.` : 'This initiator shows no plans.'}
          </span>
        </div>
      </Page>
    );
  }

  const solo = shown.length === 1;
  const ctaLabel = chosen.cta || cfg.cta;
  const loginBar = !signed ? (
    <span className="dw-login">
      Already a member? <u>Log in</u>
    </span>
  ) : undefined;

  const opening = name === 'Paywall' || at === 0;
  if (closed && opening)
    return (
      <Page kind={pageBehind} device={device} member={signed} gate={gate}>
        {!gate && (
          <button type="button" className="dw-reopen" onClick={() => setClosed(false)}>
            Paywall closed · Show again
          </button>
        )}
      </Page>
    );

  // ---- 1. paywall: the pop-up, or one of the two drawers
  if (name === 'Paywall') {
    const title = member && cfg.upgradeTitle ? cfg.upgradeTitle : cfg.title;
    if (cfg.layout === 'split')
      return (
        <Page kind={pageBehind} device={device} member={signed} gate={gate}>
          <Sheet device={device} title={title} sub={cfg.subtitle} plans={shown} chosen={chosen.id} onPick={setPick} cta={ctaLabel} onCta={() => onStep(step + 1)} onClose={() => setClosed(true)} anon={!signed} />
        </Page>
      );
    if (cfg.layout === 'modal')
      return (
        <Page kind={pageBehind} device={device} member={signed} gate={gate}>
          <PlanStep device={device} title={title} sub={member ? '' : cfg.subtitle} plans={shown} chosen={chosen} onPick={setPick} cta={ctaLabel} onCta={() => onStep(step + 1)} onClose={() => setClosed(true)} link={member ? '' : cfg.freeMember} />
        </Page>
      );
    return (
      <Page kind={pageBehind} device={device} member={signed} gate={gate}>
        <Drawer device={device} top={loginBar} onClose={() => setClosed(true)}>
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
              <span>{ctaLabel}</span>
            </button>
            <button type="button" className="dw-link" onClick={() => setClosed(true)}>
              {member ? cfg.dismiss : cfg.freeMember}
            </button>
            {cfg.subtitle && <p className="dw-small">{cfg.subtitle}</p>}
          </div>
        </Drawer>
      </Page>
    );
  }

  // the X closes the pop-up. From a later screen it goes back to where the flow starts
  const close = () => (at === 0 ? setClosed(true) : onStep(start));

  // ---- no account yet: the site's own sign up
  if (name === 'Sign up')
    return (
      <Page kind={pageBehind} device={device} member={false} gate={gate}>
        <SignUp device={device} onDone={() => onStep(at + 1)} onClose={close} />
      </Page>
    );

  // the message after paying. Until V3 there isn't one, so the button goes back to how it was
  const paid = () => (steps.includes('Success') ? onStep(steps.indexOf('Success')) : setUp('idle'));
  // charging the card takes a moment, then the welcome screen
  const pay = () => {
    setUp('busy');
    timers.current.push(window.setTimeout(paid, 1400));
  };

  // ---- another card: the arrow and Save both go back to the plans
  if (name === 'Add card')
    return (
      <Page kind={member ? behind : pageBehind} device={device} member gate={member ? undefined : gate}>
        {member && behind === 'account' && <div className="dw-acct-ghost" />}
        <MethodForm device={device} kind={form} onBack={() => onStep(step - 1)} onClose={close} />
      </Page>
    );

  // ---- 2. paying: on the plans screen with a card on file, on its own screen without one
  if (name === 'Checkout' && !member)
    return (
      <Page kind={pageBehind} device={device} member gate={gate}>
        {card ? (
          <ExpressStep device={device} title={cfg.title} sub={cfg.subtitle} plans={shown} chosen={chosen} onPick={setPick} state={up} onCta={pay} onMethod={openForm} onClose={close} />
        ) : (
          <PayStep device={device} v={chosen} methods={cfg.methods} express={cfg.express} onBack={() => onStep(steps.indexOf('Paywall'))} onClose={close} onPay={pay} state={up} />
        )}
      </Page>
    );

  // ---- 3. the message, and the offer when there's one. Taking it closes the pop-up, like on the site
  if (name === 'Success' && !member)
    return (
      <Page kind={pageBehind} device={device} member gate={gate}>
        <DoneStep
          device={device}
          cfg={cfg}
          bought={chosen}
          higher={higher}
          target={cfg.upsell ? tgt : undefined}
          onTarget={setTarget}
          state={up}
          onUpgrade={() => runUpgrade(() => onStep(start))}
          onClose={() => onStep(start)}
          article={scope === 'article'}
        />
      </Page>
    );

  // ---- a member upgrades: the same screens, plus what they get back from the plan they have.
  // There's no message after it: the button says it's done and the pop-up closes
  const cr = credit(cur);
  const due = Math.max(0, Math.round((chosen.p.first - cr) * 100) / 100);
  const words = { discount: chosen.discount ? offerName(chosen.discount) : money2(due), plan: chosen.title, currentPlan: curTitle };
  const finish = () => runUpgrade(paid);
  const upgrade = {
    device,
    onClose: close,
    cta: cfg.up.cta,
    state: up,
    busy: cfg.up.upgrading,
    done: cfg.up.success,
    lines: [
      [fill(cfg.up.offerLabel, words), money2(chosen.p.first)],
      [fill(cfg.up.credit, words), '-' + money2(cr), 'credit'],
      [fill(cfg.up.dueToday, words), money2(due), 'total'],
    ] as Line[],
  };
  return (
    <Page kind={behind} device={device} member>
      {behind === 'account' && <div className="dw-acct-ghost" />}
      {card ? (
        <ExpressStep {...upgrade} title={cfg.upgradeTitle || cfg.title} sub="" plans={shown} chosen={chosen} onPick={setPick} onCta={finish} onMethod={openForm} />
      ) : (
        <PayStep {...upgrade} key={name} paid={name === 'Success'} v={chosen} methods={cfg.methods} express={cfg.express} onBack={() => onStep(steps.indexOf('Paywall'))} onPay={finish} />
      )}
    </Page>
  );
}

// ---------- the stage: the page at its real size, scaled to the box ----------
export function Stage({ device, theme = 'light', children, fit = 'width', max }: { device: Device; theme?: Theme; children: ReactNode; fit?: 'width' | 'contain'; max?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(0.4);
  const [tall, setTall] = useState(0);
  const { w } = STAGE[device];
  const h = Math.max(STAGE[device].h, tall);
  // Plans and payment on one screen is long, so the page grows until nothing is cut. On a phone it grows until the
  // card shows and the terms scroll, or it would be too small to read. Adding a card keeps the size it had
  useEffect(() => {
    const el = page.current;
    if (!el) return;
    const measure = () => {
      const cm = el.querySelector<HTMLElement>('.dw-cm.is-express');
      const sc = cm?.querySelector<HTMLElement>('.dw-cm-scroll');
      if (!cm || !sc) return el.querySelector('.dw-cm.is-form') ? undefined : setTall(0);
      const card = device === 'mobile' && sc.querySelector<HTMLElement>('.dw-methods');
      let inside = card ? card.offsetHeight + 48 : 0;
      if (card) for (let n: HTMLElement | null = card; n && n !== sc && sc.contains(n); n = n.offsetParent as HTMLElement | null) inside += n.offsetTop;
      else inside = [...sc.children].reduce((n, c) => n + (c as HTMLElement).offsetHeight, 0);
      setTall(Math.ceil((cm.offsetHeight - sc.clientHeight + inside) / (device === 'mobile' ? 0.9 : 0.85)) + 2);
    };
    measure();
    document.fonts.ready.then(measure);
    const mo = new MutationObserver(measure);
    mo.observe(el, { childList: true, subtree: true, characterData: true });
    return () => mo.disconnect();
  }, [device]);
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
        <div className={cx('pv-stage', theme === 'dark' && 'is-dark')} style={style} ref={page}>
          <ThemeCtx.Provider value={theme}>{children}</ThemeCtx.Provider>
        </div>
      </div>
    </div>
  );
}
