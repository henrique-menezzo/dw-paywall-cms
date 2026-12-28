import { useEffect, useRef, type MouseEvent } from 'react';
import { faArrowLeft, faDesktop, faExpand, faMobileScreen, faMoon, faSun } from '@fortawesome/free-solid-svg-icons';
import { Fa } from './Icon';
import { cx, Seg, useCanEdit, useModal } from './Setting';
import { MEMBER_PLANS, PLANS, fieldLabel, plan, scopeName, type PlanId, type Scope } from '../data';
import { changedKeys, get, ofEveryone, panelFor, show, stepForPanel, testFor, testReach, useDraft, useStore, type Draft, type Panel, type Viewer } from '../store';
import { openField } from '../focus';
import { Flow, Stage } from '../preview/Flow';
import { planView, resolveCfg, stepsFor, visiblePlans } from '../preview/resolve';

function useView() {
  const d = useDraft();
  const scope = useStore((s) => s.scope);
  const variant = useStore((s) => s.variant);
  const pv = useStore((s) => s.pv);
  const t = scope !== 'default' && scope !== 'profile' ? testFor(d, scope) : undefined;
  const v = t && variant && variant !== 'a' ? variant : null;
  const viewer: Viewer = scope === 'manageMembershipOffer' || scope === 'profile' ? 'member' : pv.viewer;
  return { d, scope, v, t, pv, viewer };
}

function Who() {
  const { scope, pv, viewer } = useView();
  const setPv = useStore((s) => s.setPv);
  const fixed = scope === 'manageMembershipOffer' || scope === 'profile';
  return (
    <div className="pv-who">
      {fixed ? (
        <span className="pv-fixed">Member</span>
      ) : (
        <Seg
          value={pv.viewer}
          set={(viewer) => setPv({ viewer, step: 0 })}
          options={[
            { value: 'new', label: 'New', title: 'New subscriber' },
            { value: 'saved', label: 'Saved card', title: 'Signed in, no plan yet, with a card on file' },
            { value: 'member', label: 'Member' },
          ]}
        />
      )}
      {viewer === 'member' && (
        <label className="pv-cur">
          <select value={pv.cur} onChange={(e) => setPv({ cur: e.target.value as PlanId })} aria-label="Member’s current plan">
            {MEMBER_PLANS.map((p) => (
              <option key={p} value={p}>
                on {plan(p).name}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}

function Device() {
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

function ThemeSwitch() {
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

export function Steps({ marks }: { marks?: Set<string> }) {
  const { d, scope, v, pv, viewer } = useView();
  const setPv = useStore((s) => s.setPv);
  const steps = stepsFor(scope, resolveCfg(d, scope, v), viewer);
  if (steps.length < 2) return null;
  const on = Math.min(pv.step, steps.length - 1);
  return (
    <ol className="pv-steps">
      {steps.map((s, i) => (
        <li key={s}>
          <button type="button" className={cx(i === on && 'is-on')} onClick={() => setPv({ step: i })}>
            {viewer === 'saved' && s === 'Checkout' ? 'Plans and payment' : s}
            {marks?.has(s) && <i className="dot is-variant" />}
          </button>
        </li>
      ))}
    </ol>
  );
}

function caption(d: Draft, scope: Scope, v: string | null, viewer: Viewer, cur: PlanId, panel: Panel, step: string): string {
  const cfg = resolveCfg(d, scope, v);
  if (scope === 'profile') return '';
  if (viewer === 'saved' && step === 'Checkout') return 'The title, small line and plans can change. The rest is fixed.';
  if (viewer === 'member' && panel === 'checkout') return 'Members upgrade in one step and never see checkout. Pick New to see it.';
  if (viewer === 'member') {
    const vis = visiblePlans(cfg, 'member', cur);
    if (!vis.length) return `${plan(cur).name} members see nothing here. No plan in this list is above theirs.`;
    if (vis.length < cfg.plans.length) return `${plan(cur).name} members only see plans above theirs: ${vis.map((p) => p.title).join(', ')}.`;
  }
  return '';
}

// ---------- click a line of text in the preview to edit it ----------
const norm = (t: string) => t.replace(/\s+/g, ' ').trim();
const esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
type Spot = { key: string; re: RegExp; plan?: PlanId };

// every piece of copy that can show in the preview, as a pattern ({discount} and friends match anything)
function spotsFor(d: Draft, scope: Scope, v: string | null, viewer: Viewer): Spot[] {
  const out: Spot[] = [];
  const add = (key: string, text: string, planId?: PlanId) => {
    const t = norm(text);
    if (t.length < 2) return;
    const body = t
      .split(/\{\w+\}/)
      .map(esc)
      .join('.+?');
    out.push({ key, re: new RegExp(`^${body}$`, 'i'), plan: planId });
  };
  const keys = new Set([...Object.keys(d.defaults), ...Object.keys(d.overrides[scope] ?? {})]);
  for (const k of keys) {
    if (k.startsWith('plan.') || k.startsWith('rollout.') || k === 'paywall.layout') continue;
    const val = get(d, scope, k, v);
    if (typeof val === 'string') add(k, val);
  }
  for (const { id } of PLANS) {
    const p = planView(d, scope, id, v);
    add(`plan.${id}.title`, p.title, id);
    if (p.desc) add(`plan.${id}.desc`, p.desc, id);
  }
  // members see the upgrade title when there is one
  if (viewer === 'member') out.sort((a, b) => Number(b.key === 'paywall.upgradeTitle') - Number(a.key === 'paywall.upgradeTitle'));
  return out;
}

// text inside a button or link stays a button: clicking it moves through the flow
function editableText(stage: HTMLElement, spots: Spot[]) {
  stage.querySelectorAll('[data-edit]').forEach((el) => el.removeAttribute('data-edit'));
  stage.querySelectorAll<HTMLElement>('h1, h2, h3, h4, p, span, strong, b, em, small, li, div, label').forEach((el) => {
    if (el.closest('button, a, input, select, textarea')) return;
    const t = norm(el.textContent ?? '');
    if (!t || t.length > 300) return;
    if ([...el.children].some((c) => norm(c.textContent ?? '') === t)) return;
    const hit = spots.find((s) => s.re.test(t));
    if (hit) el.setAttribute('data-edit', hit.key);
  });
}

export function PreviewPanel() {
  const { d, scope, v, pv, viewer } = useView();
  const setPv = useStore((s) => s.setPv);
  const offers = useStore((s) => s.offers);
  const cfg = resolveCfg(d, scope, v);
  const panel = useStore((s) => s.panel);
  const canEdit = useCanEdit();
  const steps = stepsFor(scope, cfg, viewer);
  const cap = caption(d, scope, v, viewer, pv.cur, panel, steps[Math.min(pv.step, steps.length - 1)]);
  const area = useRef<HTMLDivElement>(null);
  const spots = useRef<Spot[]>([]);
  spots.current = spotsFor(d, scope, v, viewer);
  // tag the copy every time the preview changes, including its own clicks
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    let raf = 0;
    const tag = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => editableText(el, spots.current));
    };
    tag();
    const mo = new MutationObserver(tag);
    mo.observe(el, { childList: true, subtree: true, characterData: true });
    return () => {
      mo.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);
  useEffect(() => {
    if (area.current) editableText(area.current, spots.current);
  });
  const onClick = (e: MouseEvent) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-edit]');
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    openField(el.dataset.edit!);
  };
  return (
    <div className="pv">
      <div className="pv-bar">
        <Who />
        <ThemeSwitch />
        <Device />
        <button type="button" className="icon-btn" title="Full screen" onClick={() => setPv({ full: true })}>
          <Fa icon={faExpand} size={14} />
        </button>
      </div>
      <div className={cx('pv-area', canEdit && 'can-edit')} ref={area} onClickCapture={canEdit ? onClick : undefined}>
        <Stage device={pv.device} theme={pv.theme} fit="contain">
          <Flow cfg={cfg} scope={scope} viewer={viewer} cur={pv.cur} device={pv.device} step={pv.step} onStep={(step) => setPv({ step })} offers={offers} />
        </Stage>
      </div>
      <div className="pv-foot">
        <Steps />
        {cap ? <p className="pv-cap">{cap}</p> : <p className="pv-tip">{canEdit ? 'Click a title or a line of text to change it.' : 'Click through to see each screen.'}</p>}
      </div>
    </div>
  );
}

function Bar({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="fs-bar">
      <button type="button" className="fs-back" onClick={onClose}>
        <Fa icon={faArrowLeft} size={14} /> Back to editing
      </button>
      <b className="fs-title">{title}</b>
      <Who />
      <ThemeSwitch />
      <Device />
    </div>
  );
}

export function FullPreview() {
  const { d, scope, v, t, pv, viewer } = useView();
  const setPv = useStore((s) => s.setPv);
  const offers = useStore((s) => s.offers);
  const close = () => setPv({ full: false });
  const modal = useModal(close);
  const cfg = resolveCfg(d, scope, v);
  return (
    <dialog className="fs" {...modal} aria-label="Full screen preview">
      <Bar title={`${scopeName(scope)}${t ? ` · ${v ? t.variants.find((x) => x.id === v)?.name : 'Original'}` : ''}`} onClose={close} />
      <div className="fs-stage">
        <Stage device={pv.device} theme={pv.theme} fit="contain" max={1}>
          <Flow cfg={cfg} scope={scope} viewer={viewer} cur={pv.cur} device={pv.device} step={pv.step} onStep={(step) => setPv({ step })} offers={offers} />
        </Stage>
      </div>
      <div className="fs-foot">
        <Steps />
      </div>
    </dialog>
  );
}

const PART_NAMES: Record<string, string> = { paywall: 'Paywall', checkout: 'Checkout', upgrade: 'Upgrade' };

// every version of the test side by side, on the same screen, viewer and device
export function Compare() {
  const { d, scope, t, pv, viewer } = useView();
  const setPv = useStore((s) => s.setPv);
  const offers = useStore((s) => s.offers);
  const close = () => setPv({ compare: false });
  const modal = useModal(close);
  const base = stepsFor(scope, resolveCfg(d, scope, null), viewer) as string[];
  const part = (k: string, v: string) => panelFor(d, scope, k, v) ?? 'paywall';
  // the screen a change shows on
  const screen = (k: string, v: string) => (k === 'checkout.success' ? 'Success' : k === 'paywall.layout' ? 'Paywall' : stepForPanel(part(k, v), viewer));
  const marks = new Set<string>();
  t?.variants.forEach((x) => x.id !== 'a' && changedKeys(d, scope, x.id).forEach((k) => marks.add(screen(k, x.id))));
  if (viewer === 'saved' && marks.has('Paywall')) marks.add('Checkout');
  // open on the first screen where the versions differ
  useEffect(() => {
    const i = base.findIndex((x) => marks.has(x));
    if (i >= 0 && !marks.has(base[pv.step])) setPv({ step: i });
  }, [viewer]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!t) return null;
  const reach = testReach(d, scope);
  const now = base[Math.min(pv.step, base.length - 1)];
  const edit = (id: string) => {
    const st = useStore.getState();
    st.setPv({ compare: false });
    st.setVariant(id === 'a' ? null : id);
  };
  return (
    <dialog className="fs" {...modal} aria-label="Compare versions">
      <Bar title={t.name} onClose={close} />
      <div className="fs-cols" style={{ gridTemplateColumns: `repeat(${t.variants.length}, minmax(0, 1fr))` }}>
        {t.variants.map((x, i) => {
          const cfg = resolveCfg(d, scope, x.id === 'a' ? null : x.id);
          const keys = x.id === 'a' ? [] : changedKeys(d, scope, x.id);
          // a version can open differently, so its screens are matched by name
          const steps = stepsFor(scope, cfg, viewer) as string[];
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
                  <Flow cfg={cfg} scope={scope} viewer={viewer} cur={pv.cur} device={pv.device} step={Math.max(0, steps.indexOf(now))} onStep={(n) => setPv({ step: Math.max(0, base.indexOf(steps[n])) })} offers={offers} />
                </Stage>
              </div>
              {/* what this version changes, by part of the flow */}
              <ul className="fs-what">
                {x.id === 'a' ? (
                  <li className="is-quiet">As it is now</li>
                ) : keys.length ? (
                  (['paywall', 'checkout', 'upgrade'] as const).map((p) => {
                    const mine = keys.filter((k) => part(k, x.id) === p);
                    if (!mine.length) return null;
                    return (
                      <li key={p}>
                        <b>{PART_NAMES[p]}</b>
                        {mine.map((k) => (
                          <span key={k}>
                            {fieldLabel(k)}: {show(get(d, scope, k, x.id), k)}
                          </span>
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
        <Steps marks={marks} />
      </div>
    </dialog>
  );
}
