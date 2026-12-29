import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { faArrowLeft, faDesktop, faExpand, faMobileScreen, faMoon, faSun } from '@fortawesome/free-solid-svg-icons';
import { Fa } from './Icon';
import { cx, Seg, Toggle, useCanEdit, useModal } from './Setting';
import { AB_CHECKOUT, CHECKOUT, MEMBER_PLANS, PLAN_FIELDS, fieldLabel, plan, scopeName, type PlanId, type Scope } from '../data';
import { changedKeys, get, getPlans, hasCard, isMember, ofEveryone, panelFor, parentValue, show, stepForPanel, testFor, testReach, useDraft, useStore, viewerOn, withCard, type Draft, type Viewer } from '../store';
import { ALL, closeChange, needsCard, openField, pickPerson, screensOf } from '../focus';
import { Flow, Stage } from '../preview/Flow';
import { oneScreen, resolveCfg, stepAt, stepsFor, visiblePlans } from '../preview/resolve';
import { diffKeys, editKey, editableText, pickedFirst, spotsFor, useRetag } from '../preview/spots';
import { Pane, type Side } from './Pane';

function useView() {
  const d = useDraft();
  const scope = useStore((s) => s.scope);
  const variant = useStore((s) => s.variant);
  const pv = useStore((s) => s.pv);
  const t = scope !== 'default' && scope !== 'profile' ? testFor(d, scope) : undefined;
  const v = t && variant && variant !== 'a' ? variant : null;
  const viewer = viewerOn(scope, pv.viewer);
  const keys = scope === 'default' ? [] : changedKeys(d, scope, v);
  // the override shown next to Default. A reset one has nothing left to show
  const diff = pv.diff && (pv.diff === ALL ? keys.length > 0 : keys.includes(pv.diff)) ? pv.diff : null;
  return { d, scope, v, t, pv, viewer, keys, diff };
}

export const onlyMembers = (scope: Scope) => scope === 'manageMembershipOffer' || scope === 'profile';

// going to No account and back keeps the plan you had
let lastAccount: Viewer = 'new';

// No account, or an account: the plan it has, and whether there's a card on file. The card changes the whole flow,
// since the plans and the payment become one screen. In a drawer they don't, so before V3 it has nothing to show there
export function Who({ scope, viewer, cur, popup, set }: { scope: Scope; viewer: Viewer; cur: PlanId; popup: boolean; set: (x: { viewer?: Viewer; cur?: PlanId }) => void }) {
  const members = onlyMembers(scope);
  const account = viewer !== 'anon';
  useEffect(() => {
    if (account && !members) lastAccount = viewer;
  }, [viewer, account, members]);
  return (
    <div className="pv-who">
      {members ? (
        <span className="pv-fixed">Account</span>
      ) : (
        <Seg
          value={account ? 'account' : 'anon'}
          set={(x) => (x === 'account') !== account && set({ viewer: x === 'account' ? lastAccount : 'anon' })}
          options={[
            { value: 'anon', label: 'No account', title: 'Someone who isn’t signed in' },
            { value: 'account', label: 'Account', title: 'Someone who is signed in' },
          ]}
        />
      )}
      {account && (
        <label className="pv-cur">
          <select
            value={isMember(viewer) ? cur : 'free'}
            onChange={(e) => {
              const id = e.target.value as PlanId | 'free';
              set(id === 'free' ? { viewer: withCard('new', hasCard(viewer)) } : { viewer: withCard('member', hasCard(viewer)), cur: id });
            }}
            aria-label="Plan they have"
          >
            {!members && <option value="free">Free</option>}
            {MEMBER_PLANS.map((p) => (
              <option key={p} value={p}>
                {plan(p).name}
              </option>
            ))}
          </select>
        </label>
      )}
      {account && scope !== 'profile' && (CHECKOUT || popup) && <Toggle free on={hasCard(viewer)} set={(x) => set({ viewer: withCard(viewer, x) })} label="Express Checkout" />}
    </div>
  );
}
// turning the card on goes to the screen where it shows
export const cardOn = (before: Viewer, after?: Viewer) => !!after && hasCard(after) && !hasCard(before);

// the one for the page you're editing
function WhoHere() {
  const { d, scope, v, pv, viewer } = useView();
  const panel = useStore((s) => s.panel);
  // switching keeps the tab you're on, and shows its screen
  const step = (who: Viewer) => Math.max(0, stepAt(stepsFor(scope, resolveCfg(d, scope, v), who) as string[], cardOn(viewer, who) ? 'Checkout' : stepForPanel(panel)));
  return <Who scope={scope} viewer={viewer} cur={pv.cur} popup={get(d, scope, 'paywall.layout', v) === 'modal'} set={(x) => pickPerson(x, x.viewer && x.viewer !== viewer ? step(x.viewer) : undefined)} />;
}

// a click in the preview goes to another screen only when there is one
export const within = (n: number, steps: string[]) => n >= 0 && n < steps.length;
const paying = (step: string) => step === 'Checkout' || step === 'Add card';

export function Device() {
  const pv = useStore((s) => s.pv);
  const setPv = useStore((s) => s.setPv);
  return (
    <Seg
      value={pv.device}
      set={(device) => setPv({ device })}
      className="is-icons"
      options={[
        { value: 'mobile', label: <Fa icon={faMobileScreen} size={14} />, title: 'Phone' },
        { value: 'desktop', label: <Fa icon={faDesktop} size={14} />, title: 'Desktop' },
      ]}
    />
  );
}

export function ThemeSwitch() {
  const pv = useStore((s) => s.pv);
  const setPv = useStore((s) => s.setPv);
  return (
    <Seg
      value={pv.theme}
      set={(theme) => setPv({ theme })}
      className="is-icons"
      options={[
        { value: 'light', label: <Fa icon={faSun} size={14} />, title: 'Light mode' },
        { value: 'dark', label: <Fa icon={faMoon} size={13} />, title: 'Dark mode' },
      ]}
    />
  );
}

// with a card on file, plans and payment are one screen: the paywall
export const stepLabel = (s: string, steps: string[]) => (s === 'Add card' ? 'Payment method' : s === 'Checkout' && !steps.includes('Paywall') ? 'Paywall' : s);

export function Steps({ steps, on, set, marks, variant }: { steps: string[]; on: number; set: (i: number) => void; marks?: Set<string>; variant?: boolean }) {
  if (steps.length < 2) return null;
  return (
    <ol className="pv-steps" data-help="preview-steps">
      {steps.map((s, i) => (
        <li key={s}>
          <button type="button" className={cx(i === on && 'is-on')} aria-current={i === on ? 'step' : undefined} onClick={() => set(i)}>
            {stepLabel(s, steps)}
            {marks?.has(s) && <i className={cx('dot', variant && 'is-variant')} />}
          </button>
        </li>
      ))}
    </ol>
  );
}
function StepsHere() {
  const { d, scope, v, pv, viewer, keys, diff } = useView();
  const setPv = useStore((s) => s.setPv);
  const steps = stepsFor(scope, resolveCfg(d, scope, v), viewer) as string[];
  const dots = diff ? screensOf(keys, viewer, d, scope, v, steps) : undefined;
  return <Steps steps={steps} on={Math.min(pv.step, steps.length - 1)} set={(step) => setPv({ step })} marks={dots} variant={!!v} />;
}

// an override next to what Default says, with only that one tinted
function Split({ onEdit }: { onEdit?: (k: string) => void }) {
  const { d, scope, v, t, pv, viewer, diff } = useView();
  const setPv = useStore((s) => s.setPv);
  const one = diff && diff !== ALL ? diff : undefined;
  // a version is compared with the original, a place with Default
  const before: Side = { name: v ? (t?.variants[0].name ?? 'Original') : 'Default', d: v ? d : { ...d, overrides: { ...d.overrides, [scope]: {} } }, v: null };
  const after: Side = { name: v ? (t?.variants.find((x) => x.id === v)?.name ?? '') : scopeName(scope), d, v };
  const sides = [before, after].map((s) => ({ ...s, cfg: resolveCfg(s.d, scope, s.v) }));
  const keys = one ? new Set([one]) : diffKeys(before.d, d, scope, null, v);
  const lists = sides.map((s) => getPlans(s.d, scope, s.v));
  // screens are matched by name: a pop-up and a drawer don't have the same ones
  const steps = sides.map((s) => stepsFor(scope, s.cfg, viewer) as string[]);
  const now = steps[1][Math.min(pv.step, steps[1].length - 1)];
  // the pop-up can have the plans and the payment on one screen, and a drawer never does: there, it's the plans that match
  const match = (i: number) => (i === 0 && now === 'Checkout' && !(one && needsCard(one)) && oneScreen(sides[1].cfg.layout, viewer) && !oneScreen(sides[0].cfg.layout, viewer) ? 'Paywall' : now);
  return (
    <div className={cx('hs-cols', `is-${pv.device}`, v && 'is-variant', hasCard(viewer) && paying(now) && 'is-tall')}>
      {sides.map((s, i) => (
        <Pane
          key={i}
          side={s}
          value={one && show(i ? get(d, scope, one, v) : parentValue(d, scope, one, v), one, pv.theme === 'dark')}
          scope={scope}
          viewer={viewer}
          cur={pv.cur}
          step={Math.max(0, stepAt(steps[i], match(i)))}
          onStep={(n) => within(n, steps[i]) && setPv({ step: Math.max(0, stepAt(steps[1], steps[i][n])) })}
          keys={keys}
          plans={[...(keys.has('plans.list') ? lists[i].filter((p) => !lists[1 - i].includes(p)) : []), ...pickedFirst(keys, s.cfg, viewer, pv.cur)]}
          offers={[]}
          focus={one}
          at={`${diff}`}
          onEdit={i ? onEdit : undefined}
        />
      ))}
    </div>
  );
}

function caption(d: Draft, scope: Scope, v: string | null, viewer: Viewer, cur: PlanId, step: string): string {
  const cfg = resolveCfg(d, scope, v);
  if (scope === 'profile') return '';
  if (step === 'Sign up') return `The site’s own sign up. It opens ${cfg.layout === 'modal' ? 'before the plans' : 'after they pick a plan'}, and there’s nothing to change on it.`;
  if (step === 'Add card') return 'This screen is the same everywhere, so there’s nothing to change on it.';
  if (viewer === 'saved' && step === 'Checkout') return 'The title, small line and plans can change. The rest is fixed.';
  if (isMember(viewer)) {
    const vis = visiblePlans(cfg, viewer, cur);
    if (!vis.length) return `${plan(cur).name} members see nothing here. No plan in this list is above theirs.`;
    if (step === 'Success') return 'Members only see the button change, then the pop-up closes.';
    if (vis.length < cfg.plans.length) return `${plan(cur).name} members only see plans above theirs: ${vis.map((p) => p.title).join(', ')}.`;
  }
  return '';
}

const crowd = (v: Viewer, cur: PlanId) => (v === 'anon' ? 'People without an account' : `${isMember(v) ? plan(cur).name : 'Free'} members`);
const short = (v: Viewer, cur: PlanId) => (v === 'anon' ? 'No account' : isMember(v) ? plan(cur).name : 'Free');

export function PreviewPanel() {
  const { d, scope, v, t, pv, viewer, diff } = useView();
  const setPv = useStore((s) => s.setPv);
  const offers = useStore((s) => s.offers);
  const cfg = resolveCfg(d, scope, v);
  const canEdit = useCanEdit();
  const steps = stepsFor(scope, cfg, viewer);
  const tip = scope === 'profile' ? '' : !canEdit ? (steps.length > 1 ? 'Click through to see each screen.' : '') : CHECKOUT || oneScreen(cfg.layout, viewer) ? 'Click a title or a line of text to change it.' : 'Click a title, a line of text or the button to change it.';
  const cap = caption(d, scope, v, viewer, pv.cur, steps[Math.min(pv.step, steps.length - 1)]);
  const area = useRef<HTMLDivElement>(null);
  const spots = spotsFor(d, scope, v, viewer);
  useRetag(area, (el) => !diff && editableText(el, spots));
  const onClick = (e: MouseEvent) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-edit]');
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    // what a member clicks is the members' title, even while it's the same as everyone's
    const k = editKey(el, area.current, spots);
    openField(k === 'paywall.title' && isMember(viewer) ? 'paywall.upgradeTitle' : k);
  };
  return (
    <div className="pv">
      <div className="pv-bar" data-help="preview-who">
        <WhoHere />
        <div className="pv-tools" data-help="preview-tools">
          <ThemeSwitch />
          <Device />
          <button type="button" className="icon-btn" title="Full screen" onClick={() => setPv({ full: true })}>
            <Fa icon={faExpand} size={14} />
          </button>
        </div>
      </div>
      {diff ? (
        <div className="pv-area is-split">
          <Split onEdit={canEdit ? openField : undefined} />
        </div>
      ) : (
        <div className={cx('pv-area', canEdit && 'can-edit')} ref={area} onClickCapture={canEdit ? onClick : undefined}>
          <Stage device={pv.device} theme={pv.theme} fit="contain">
            <Flow cfg={cfg} scope={scope} viewer={viewer} cur={pv.cur} device={pv.device} step={pv.step} onStep={(step) => within(step, stepsFor(scope, cfg, viewer)) && setPv({ step })} offers={offers} />
          </Stage>
        </div>
      )}
      <div className="pv-foot">
        <StepsHere />
        {pv.back ? (
          <p className="pv-cap">
            {`${crowd(viewerOn(scope, pv.back.viewer), pv.back.cur)} don’t see this. Showing ${short(viewer, pv.cur)}. `}
            <button type="button" className="link" onClick={closeChange}>
              Back to {short(viewerOn(scope, pv.back.viewer), pv.back.cur)}
            </button>
          </p>
        ) : diff ? (
          <button type="button" className="link pv-one" onClick={closeChange}>
            Show only {v ? t?.variants.find((x) => x.id === v)?.name : scopeName(scope)}
          </button>
        ) : cap ? <p className="pv-cap">{cap}</p> : tip && <p className="pv-tip">{tip}</p>}
      </div>
    </div>
  );
}

export function Bar({ title, back = 'Back to editing', onClose, children }: { title: string; back?: string; onClose: () => void; children?: ReactNode }) {
  return (
    <div className="fs-bar">
      <button type="button" className="fs-back" onClick={onClose}>
        <Fa icon={faArrowLeft} size={14} /> {back}
      </button>
      <b className="fs-title">{title}</b>
      {children ?? <WhoHere />}
      <ThemeSwitch />
      <Device />
    </div>
  );
}

export function FullPreview() {
  const { d, scope, v, t, pv, viewer, diff } = useView();
  const setPv = useStore((s) => s.setPv);
  const offers = useStore((s) => s.offers);
  const close = () => setPv({ full: false });
  const modal = useModal(close);
  const cfg = resolveCfg(d, scope, v);
  return (
    <dialog className="fs" {...modal} aria-label="Full screen preview">
      <Bar title={`${scopeName(scope)}${t ? ` · ${v ? t.variants.find((x) => x.id === v)?.name : 'Original'}` : ''}`} onClose={close} />
      {diff ? (
        <Split />
      ) : (
        <div className="fs-stage">
          <Stage device={pv.device} theme={pv.theme} fit="contain" max={1}>
            <Flow cfg={cfg} scope={scope} viewer={viewer} cur={pv.cur} device={pv.device} step={pv.step} onStep={(step) => within(step, stepsFor(scope, cfg, viewer)) && setPv({ step })} offers={offers} />
          </Stage>
        </div>
      )}
      <div className="fs-foot">
        <StepsHere />
      </div>
    </dialog>
  );
}

const PART_NAMES: Record<string, string> = { paywall: 'Paywall', checkout: 'Checkout', success: 'Success' };

// the same change on several plans reads as one
function inFewWords(keys: string[], value: (k: string) => string): string[] {
  const field = (k: string) => (k.startsWith('plan.') ? k.split('.')[2] : '');
  const twins = (k: string) => keys.filter((o) => field(k) && field(o) === field(k) && value(o) === value(k));
  return [
    ...new Set(
      keys.map((k) => {
        const n = twins(k).length;
        const f = PLAN_FIELDS[field(k)];
        return n > 1 ? `${f[0].toUpperCase()}${f.slice(1)} on ${n} plans: ${value(k)}` : `${fieldLabel(k)}: ${value(k)}`;
      }),
    ),
  ];
}

// every version of the test side by side, on the same screen, viewer and device
export function Compare() {
  const { d, scope, v, t, pv, viewer } = useView();
  const setPv = useStore((s) => s.setPv);
  const offers = useStore((s) => s.offers);
  const close = () => setPv({ compare: false });
  const modal = useModal(close);
  // A version can open differently, so its screens can be others or come in another order. They're matched by name,
  // and the list below is the one with the most screens
  const stepsOf = (id: string | null) => stepsFor(scope, resolveCfg(d, scope, id === 'a' ? null : id), viewer) as string[];
  const mine = stepsOf(v);
  const base = (t?.variants ?? []).map((x) => stepsOf(x.id)).reduce((a, b) => (b.length > a.length ? b : a), mine);
  const [screen, setScreen] = useState(mine[Math.min(pv.step, mine.length - 1)]);
  const on = Math.max(0, stepAt(base, screen));
  const now = base[on];
  // the editor stays on the same screen for when this closes
  const goTo = (name: string, who: { viewer?: Viewer; cur?: PlanId } = {}) => {
    setScreen(name);
    pickPerson(who, Math.max(0, stepAt(mine, name)));
  };
  const part = (k: string, v: string) => panelFor(d, scope, k, v);
  // the screens where some version is different, for whoever is on
  const marks = new Set<string>();
  t?.variants.forEach((x) => x.id !== 'a' && screensOf(changedKeys(d, scope, x.id), viewer, d, scope, x.id, base).forEach((k) => marks.add(k)));
  // open on the first screen where the versions differ. After that it only moves when asked
  useEffect(() => {
    const first = base.find((x) => marks.has(x));
    if (first && !marks.has(now)) goTo(first);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!t) return null;
  const reach = testReach(d, scope);
  const edit = (id: string) => {
    const st = useStore.getState();
    st.setPv({ compare: false, step: Math.max(0, stepAt(stepsOf(id), now)) });
    st.setVariant(id === 'a' ? null : id);
  };
  return (
    <dialog className="fs" {...modal} aria-label="Compare versions">
      <Bar title={t.name} onClose={close}>
        <Who scope={scope} viewer={viewer} cur={pv.cur} popup={t.variants.some((x) => get(d, scope, 'paywall.layout', x.id === 'a' ? null : x.id) === 'modal')} set={(x) => (x.viewer && x.viewer !== viewer ? goTo(cardOn(viewer, x.viewer) ? 'Checkout' : now === 'Add card' ? 'Checkout' : now, x) : pickPerson(x))} />
      </Bar>
      <div className="fs-cols" style={{ gridTemplateColumns: `repeat(${t.variants.length}, minmax(0, 1fr))` }}>
        {t.variants.map((x, i) => {
          const cfg = resolveCfg(d, scope, x.id === 'a' ? null : x.id);
          const keys = x.id === 'a' ? [] : changedKeys(d, scope, x.id);
          const steps = stepsOf(x.id);
          return (
            <div key={x.id} className="fs-col">
              <div className="fs-head">
                <p className={cx('fs-name', `is-v${i}`)}>
                  <i />
                  {x.name} <span>{ofEveryone(x.split, reach)}% of everyone</span>
                </p>
                <button type="button" className="link" onClick={() => edit(x.id)}>
                  Edit
                </button>
              </div>
              <div className="fs-col-stage">
                <Stage device={pv.device} theme={pv.theme} fit="contain" max={1}>
                  <Flow cfg={cfg} scope={scope} viewer={viewer} cur={pv.cur} device={pv.device} step={Math.max(0, stepAt(steps, now))} onStep={(n) => within(n, steps) && goTo(steps[n])} offers={offers} />
                </Stage>
              </div>
              {/* what this version changes, by part of the flow */}
              <ul className="fs-what">
                {x.id === 'a' ? (
                  <li className="is-quiet">As it is now</li>
                ) : keys.length ? (
                  (['paywall', 'checkout', 'success'] as const).map((p) => {
                    const mine = keys.filter((k) => part(k, x.id) === p);
                    if (!mine.length) return null;
                    return (
                      <li key={p}>
                        {AB_CHECKOUT && <b>{PART_NAMES[p]}</b>}
                        {inFewWords(mine, (k) => show(get(d, scope, k, x.id), k, pv.theme === 'dark')).map((line) => (
                          <span key={line}>{line}</span>
                        ))}
                      </li>
                    );
                  })
                ) : (
                  <li className="is-quiet">No changes yet</li>
                )}
              </ul>
            </div>
          );
        })}
      </div>
      <div className="fs-foot">
        <Steps steps={base} on={on} set={(i) => goTo(base[i])} marks={marks} variant />
      </div>
    </dialog>
  );
}
