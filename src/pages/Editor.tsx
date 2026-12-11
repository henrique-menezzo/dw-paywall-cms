import { useEffect, useRef, type ReactNode } from 'react';
import { faTableColumns } from '@fortawesome/free-solid-svg-icons';
import { Crumbs } from '../components/Page';
import { Fa } from '../components/Icon';
import { Card, Field, Mark, Methods, Text, Toggle, cx, useSetting } from '../components/Setting';
import { PlansEditor } from '../components/PlansEditor';
import { OfferCards } from '../components/OfferCards';
import { PreviewPanel } from '../components/PreviewPanel';
import { PublishButton } from '../components/Publish';
import { INITIATORS, PARTS, initiator, scopeName, type InitiatorId, type Layout, type Method, type Scope } from '../data';
import { changedKeys, panelOf, panelsFor, stepForPanel, testFor, versionChanges, useDraft, useStore, type Draft, type Panel } from '../store';
import { resolveCfg, stepsFor } from '../preview/resolve';

const resolveSteps = (d: Draft, scope: Scope, v: string | null, viewer: 'new' | 'member') => stepsFor(scope, resolveCfg(d, scope, v), viewer) as string[];

const PANEL_NAMES: Record<Panel, string> = { offer: 'Offer card', paywall: 'Paywall', plans: 'Plans', checkout: 'Checkout', upgrade: 'Upgrade' };


// the tab that goes with each screen in the preview
const panelForStep = (step: string, cur: Panel): Panel | null =>
  step === 'Offer card' ? 'offer' : step === 'Paywall' ? 'paywall' : step === 'Profile' ? 'plans' : step === 'Checkout' ? 'checkout' : step === 'Success' ? (cur === 'upgrade' ? 'upgrade' : 'checkout') : step === 'Upgrade' || step === 'Confirm' || step === 'Done' ? 'upgrade' : null;

function sub(scope: Scope) {
  if (scope === 'default') return 'Every entry point starts from these. A change here reaches every entry point that doesn’t set its own.';
  if (scope === 'profile') return 'Plans and discounts on Manage Membership.';
  return initiator(scope)!.where;
}

function TitleSwitch() {
  const scope = useStore((s) => s.scope);
  const go = useStore((s) => s.go);
  return (
    <h1 tabIndex={-1} id="page-title">
    <label className="title-switch" title="Switch to another place">
      <span>{scope === 'default' ? 'Default settings' : scopeName(scope)}</span>
      <select value={scope} onChange={(e) => go('editor', e.target.value as Scope)} aria-label="Switch to another place">
        <option value="default">Default settings</option>
        {INITIATORS.map((i) => (
          <option key={i.id} value={i.id}>
            {i.name}
          </option>
        ))}
        <option value="profile">Profile</option>
      </select>
      <i className="ts-chev" aria-hidden>
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3.5 5.5L7 9l3.5-3.5" />
        </svg>
      </i>
    </label>
    </h1>
  );
}

// ---------- top of the panel: who gets it, and the A/B test ----------
function Rollout() {
  const scope = useStore((s) => s.scope);
  const native = useSetting('rollout.native');
  const traffic = useSetting('rollout.traffic');
  const n = Number(traffic.value);
  const on = !!native.value;
  return (
    <div className="top">
      <div className={cx('f is-row', native.mine && 'is-changed', native.locked && 'is-locked')} data-key="rollout.native">
        <span className="f-label">
          Pay without leaving the page <Mark k="rollout.native" label="Pay without leaving the page" />
        </span>
        <Toggle on={on} set={(x) => !native.locked && native.set(x)} name="Pay without leaving the page" />
      </div>
      {on && (
        <div className={cx('f is-row', traffic.mine && 'is-changed', traffic.locked && 'is-locked')} data-key="rollout.traffic">
          <span className="f-label">
            Shown to <Mark k="rollout.traffic" label="Shown to" />
          </span>
          <span className="pct">
            <input className="i" type="number" min={0} max={100} step={5} value={n} disabled={traffic.locked} onChange={(e) => traffic.set(Math.max(0, Math.min(100, Number(e.target.value) || 0)))} aria-label="Shown to" />
            <i>%</i>
          </span>
        </div>
      )}
      {(!on || n < 100) && (
        <p className="f-hint">
          {!on ? (scope === 'article' ? 'The paywall still shows. Its button takes people to the subscribe page.' : 'Everyone here goes to the subscribe page to pay.') : n === 0 ? 'Nobody sees it yet. Everyone goes to the subscribe page.' : `The other ${100 - n}% go to the subscribe page.`}
        </p>
      )}
    </div>
  );
}

// the test: what it changes, the versions as a list (it grows to four), and one button to compare them
function TestRow({ scope, onOpenPart }: { scope: InitiatorId; onOpenPart: (p: Panel) => void }) {
  const d = useDraft();
  const t = testFor(d, scope);
  const variant = useStore((s) => s.variant);
  const setVariant = useStore((s) => s.setVariant);
  const setTestOpen = useStore((s) => s.setTestOpen);
  const setPv = useStore((s) => s.setPv);
  if (!t)
    return (
      <div className="top">
        <div className="f is-row">
          <span className="f-label">Test other versions</span>
          <button type="button" className="link" onClick={() => setTestOpen(true)}>
            Start a test
          </button>
        </div>
      </div>
    );
  const cur = variant ?? 'a';
  const part = PARTS[t.part].name;
  return (
    <div className="top">
      <div className="f is-row">
        <span className="f-label">
          Test
          <em className={cx('pill', t.status === 'live' && 'is-live')}>{t.status === 'live' ? (t.started ? 'Live' : 'Starts on publish') : 'Draft'}</em>
        </span>
        <button type="button" className="link" onClick={() => setTestOpen(true)}>
          Edit test
        </button>
      </div>
      <p className="t-sub">
        “{t.name}” changes the {part.toLowerCase()}. Pick the version to edit.
      </p>
      <div className="versions" role="group" aria-label="Version you’re editing">
        {t.variants.map((v, i) => {
          const n = v.id === 'a' ? 0 : versionChanges(d, scope, v.id);
          return (
            <button
              key={v.id}
              type="button"
              aria-pressed={cur === v.id}
              className={cx('ver', `is-v${i}`, cur === v.id && 'is-on')}
              title={v.name}
              onClick={() => {
                setVariant(v.id === 'a' ? null : v.id);
                if (v.id !== 'a') onOpenPart(t.part);
              }}
            >
              <i className="vdot" />
              <span className="ver-name">{v.name}</span>
              <small>{v.id === 'a' ? 'As it is now' : n ? `${n} ${n === 1 ? 'change' : 'changes'}` : 'No changes yet'}</small>
              <span className="ver-split">{v.split}%</span>
            </button>
          );
        })}
      </div>
      <button type="button" className="cmp-btn" onClick={() => setPv({ compare: true })}>
        <Fa icon={faTableColumns} size={13} />
        Compare side by side
      </button>
    </div>
  );
}

// ---------- tabs ----------
function Group({ title, children }: { title: string; children: ReactNode }) {
  return <Card title={title}>{children}</Card>;
}

// little pictures of the three ways the paywall can open
const LAYOUTS: { value: Layout; label: string; hint: string }[] = [
  { value: 'drawer', label: 'Drawer', hint: 'Comes up from the bottom. Video and movies use this one.' },
  { value: 'sheet', label: 'Sheet', hint: 'Comes up from the bottom with a bar on top. Articles use this one.' },
  { value: 'modal', label: 'Pop-up', hint: 'Opens in the middle of the page.' },
];
function LayoutPic({ kind }: { kind: Layout }) {
  return (
    <svg viewBox="0 0 96 60" aria-hidden>
      <rect width="96" height="60" rx="5" className="lp-page" />
      <rect x="9" y="8" width="38" height="3" rx="1.5" className="lp-line" />
      <rect x="9" y="14" width="58" height="2" rx="1" className="lp-line" />
      {kind === 'drawer' && (
        <g>
          <path d="M0 26h96v29a5 5 0 0 1-5 5H5a5 5 0 0 1-5-5z" className="lp-pw" />
          <rect x="34" y="31" width="28" height="3" rx="1.5" className="lp-ink" />
          <rect x="28" y="38" width="12" height="9" rx="1.5" className="lp-ink" />
          <rect x="42" y="38" width="12" height="9" rx="1.5" className="lp-ink" />
          <rect x="56" y="38" width="12" height="9" rx="1.5" className="lp-ink" />
          <rect x="30" y="51" width="36" height="3" rx="1.5" className="lp-ink" />
        </g>
      )}
      {kind === 'sheet' && (
        <g>
          <path d="M0 22h96v33a5 5 0 0 1-5 5H5a5 5 0 0 1-5-5z" className="lp-pw" />
          <rect x="0" y="28" width="96" height="1" className="lp-ink" opacity=".5" />
          <rect x="9" y="36" width="16" height="3" rx="1.5" className="lp-ink" />
          <rect x="9" y="42" width="11" height="2" rx="1" className="lp-ink" />
          <rect x="32" y="34" width="16" height="13" rx="1.5" className="lp-ink" />
          <rect x="51" y="34" width="16" height="13" rx="1.5" className="lp-ink" />
          <rect x="70" y="34" width="16" height="13" rx="1.5" className="lp-ink" />
          <rect x="32" y="51" width="54" height="3" rx="1.5" className="lp-ink" />
        </g>
      )}
      {kind === 'modal' && (
        <g>
          <rect x="24" y="9" width="48" height="43" rx="3" className="lp-pw" />
          <rect x="36" y="15" width="24" height="3" rx="1.5" className="lp-ink" />
          <rect x="31" y="22" width="10" height="12" rx="1.5" className="lp-ink" />
          <rect x="43" y="22" width="10" height="12" rx="1.5" className="lp-ink" />
          <rect x="55" y="22" width="10" height="12" rx="1.5" className="lp-ink" />
          <rect x="33" y="40" width="30" height="3" rx="1.5" className="lp-ink" />
        </g>
      )}
    </svg>
  );
}
function LayoutField() {
  const s = useSetting('paywall.layout');
  const cur = (s.value as Layout) || 'drawer';
  return (
    <Field k="paywall.layout" label="How it opens" hint={LAYOUTS.find((l) => l.value === cur)?.hint}>
      {(_, set) => (
        <div className="layouts" role="group" aria-label="How it opens">
          {LAYOUTS.map((l) => (
            <button key={l.value} type="button" aria-pressed={l.value === cur} className={cx(l.value === cur && 'is-on')} onClick={() => set(l.value)}>
              <LayoutPic kind={l.value} />
              {l.label}
            </button>
          ))}
        </div>
      )}
    </Field>
  );
}

function PaywallTab() {
  const layout = (useSetting('paywall.layout').value as Layout) || 'drawer';
  return (
    <PlansEditor
      before={
        <Card title="Text">
          <Field k="paywall.title" label="Title">
            {(v, set) => <Text value={v} set={set} />}
          </Field>
          <Field k="paywall.upgradeTitle" label="Title for members">
            {(v, set) => <Text value={v} set={set} placeholder="Same as the title" />}
          </Field>
          <Field k="paywall.cta" label="Button">
            {(v, set) => <Text value={v} set={set} />}
          </Field>
          <Field k="paywall.subtitle" label={layout === 'drawer' ? 'Under the button' : 'Under the title'}>
            {(v, set) => <Text value={v} set={set} placeholder="Nothing" />}
          </Field>
          {/* the article sheet only has the X; the pop-up has no link for members */}
          {layout !== 'sheet' && (
            <Field k="checkout.freeMember" label="Close link">
              {(v, set) => <Text value={v} set={set} />}
            </Field>
          )}
          {layout === 'drawer' && (
            <Field k="checkout.dismiss" label="Close link for members">
              {(v, set) => <Text value={v} set={set} />}
            </Field>
          )}
        </Card>
      }
      after={
        <Card title="Layout">
          <LayoutField />
        </Card>
      }
    />
  );
}

function CheckoutTab() {
  return (
    <>
      <Card title="Payment">
        <Field k="checkout.methods" label="Payment methods" hint="Apple Pay shows in Safari, Google Pay in Chrome.">
          {(v, set) => <Methods value={(v as Method[]) ?? []} set={(x) => set(x)} />}
        </Field>
      </Card>
      <Card title="Text">
        <Field k="checkout.express" label="Express checkout heading">
          {(v, set) => <Text value={v} set={set} />}
        </Field>
        <Field k="checkout.success" label="Success message">
          {(v, set) => <Text value={v} set={set} />}
        </Field>
      </Card>
    </>
  );
}

function UpgradeTab() {
  return (
    <>
      <p className="tokens">
        <code>{'{discount}'}</code> <code>{'{plan}'}</code> <code>{'{currentPlan}'}</code> fill in for each person.
      </p>
      <Group title="Text after someone subscribes">
        <Field k="upgrade.offerHeading" label="Heading">
          {(v, set) => <Text value={v} set={set} />}
        </Field>
        <Field k="upgrade.offerLabel" label="Plan label">
          {(v, set) => <Text value={v} set={set} />}
        </Field>
        <Field k="upgrade.offerCta" label="Button">
          {(v, set) => <Text value={v} set={set} />}
        </Field>
      </Group>
      <Group title="Text for members upgrading">
        <Field k="upgrade.cta" label="Button">
          {(v, set) => <Text value={v} set={set} />}
        </Field>
        <Field k="upgrade.upgrading" label="While it works">
          {(v, set) => <Text value={v} set={set} />}
        </Field>
        <Field k="upgrade.success" label="When it’s done">
          {(v, set) => <Text value={v} set={set} />}
        </Field>
        <Field k="upgrade.credit" label="Credit line">
          {(v, set) => <Text value={v} set={set} />}
        </Field>
        <Field k="upgrade.dueToday" label="Due today line">
          {(v, set) => <Text value={v} set={set} />}
        </Field>
      </Group>
    </>
  );
}

// ---------- the editor ----------
export function Editor() {
  const d = useDraft();
  const scope = useStore((s) => s.scope);
  const panel = useStore((s) => s.panel);
  const setPanel = useStore((s) => s.setPanel);
  const variant = useStore((s) => s.variant);
  const pv = useStore((s) => s.pv);
  const setPv = useStore((s) => s.setPv);
  const resetAll = useStore((s) => s.resetAll);
  const isInit = scope !== 'default' && scope !== 'profile';
  const t = isInit ? testFor(d, scope) : undefined;
  const v = t && variant && variant !== 'a' ? variant : null;
  const vName = v ? t!.variants.find((x) => x.id === v)?.name : '';
  const viewer = scope === 'manageMembershipOffer' || scope === 'profile' ? 'member' : pv.viewer;
  const steps = resolveSteps(d, scope, v, viewer);
  const stepName = steps[Math.min(pv.step, steps.length - 1)];
  const changed = changedKeys(d, scope, v);
  const tabs = panelsFor(scope);

  // clicking through the preview moves the panel to the matching tab.
  // Switching between New subscriber and Member keeps the tab you're on: the preview
  // jumps to that tab's screen when the viewer has one (members skip checkout).
  const lastViewer = useRef(viewer);
  useEffect(() => {
    if (lastViewer.current !== viewer) {
      lastViewer.current = viewer;
      const i = steps.indexOf(stepForPanel(panel, viewer));
      if (i >= 0 && i !== pv.step) setPv({ step: i });
      return;
    }
    const p = panelForStep(stepName, panel);
    if (p && p !== panel && tabs.includes(p)) setPanel(p);
  }, [stepName, viewer]); // eslint-disable-line react-hooks/exhaustive-deps

  const openTab = (p: Panel) => {
    setPanel(p);
    let who = viewer;
    if (p === 'checkout' && viewer === 'member') {
      who = 'new';
      setPv({ viewer: 'new' });
    }
    const list = resolveSteps(d, scope, v, who);
    const i = list.indexOf(stepForPanel(p, who));
    if (i >= 0) setPv({ step: i });
  };

  return (
    <div className="pg">
      <Crumbs here={scopeName(scope)} />
      <header className="pg-head">
        <div>
          <TitleSwitch />
          <p>{sub(scope)}</p>
        </div>
        <PublishButton />
      </header>

      <div className="ed">
        <div className="ed-preview">
          <PreviewPanel />
        </div>

        <aside className={cx('panel', v && 'in-variant')}>
          {scope !== 'profile' && (
            <Card title="Settings" className="is-settings">
              <Rollout />
              {isInit && <TestRow scope={scope as InitiatorId} onOpenPart={openTab} />}
            </Card>
          )}
          {v && (
            <p className="vnote">
              Editing <b>{vName}</b>. Only the {t!.variants.find((x) => x.id === v)?.split}% who get it see these changes.
            </p>
          )}

          {tabs.length > 1 && (
            <nav className="tabs" aria-label="Parts of the flow">
              {tabs.map((p) => {
                const dirty = changed.some((k) => panelOf(k) === p);
                return (
                  <button key={p} type="button" aria-current={panel === p || undefined} className={cx(panel === p && 'is-on')} onClick={() => openTab(p)}>
                    {PANEL_NAMES[p]}
                    {dirty && <i className={cx('dot', v && 'is-variant')} />}
                  </button>
                );
              })}
            </nav>
          )}

          <div className="panel-body">
            {v && t && panel !== t.part && (
              <div className="lock-note">
                <p>
                  <b>{vName}</b> only changes the {PARTS[t.part].name.toLowerCase()}. Everything here is the same for every version.
                </p>
                <button type="button" className="link" onClick={() => openTab(t.part)}>
                  Go to {PARTS[t.part].name}
                </button>
              </div>
            )}
            {panel === 'offer' && <OfferCards />}
            {panel === 'paywall' && <PaywallTab />}
            {panel === 'plans' && <PlansEditor />}
            {panel === 'checkout' && <CheckoutTab />}
            {panel === 'upgrade' && <UpgradeTab />}
          </div>

          {scope !== 'default' && (
            <footer className="panel-foot">
              <span>{changed.length ? `${changed.length} ${changed.length === 1 ? 'change' : 'changes'} from ${v ? 'the original' : 'Default'}` : v ? 'Same as the original' : 'Same as Default'}</span>
              {changed.length > 0 && (
                <button type="button" className="link is-quiet" onClick={resetAll}>
                  Reset all
                </button>
              )}
            </footer>
          )}
        </aside>
      </div>
    </div>
  );
}

