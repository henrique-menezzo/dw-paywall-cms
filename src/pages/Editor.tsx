import { useEffect, useLayoutEffect, useRef } from 'react';
import { faTableColumns } from '@fortawesome/free-solid-svg-icons';
import { Crumbs } from '../components/Page';
import { Fa } from '../components/Icon';
import { Card, Field, Mark, Methods, Text, Toggle, cx, useCanEdit, useSetting } from '../components/Setting';
import { PlansEditor } from '../components/PlansEditor';
import { OfferCards } from '../components/OfferCards';
import { OverridesCard, plural } from '../components/Overrides';
import { PreviewPanel } from '../components/PreviewPanel';
import { PublishButton } from '../components/Publish';
import { AB, AB_CHECKOUT, CHECKOUT, INITIATORS, LAYOUT_NAMES, canChange, initiator, scopeName, type InitiatorId, type Layout, type Method, type Scope } from '../data';
import { needsCard, openField, openTab, showField } from '../focus';
import { changedKeys, dayTime, get, getStr, hasCard, isMember, ofEveryone, panelFor, panelsFor, scheduledIn, skipOnPaywall, testFor, testReach, versionChanges, versionParts, viewerOn, useDraft, useStore, type Panel, type Viewer } from '../store';
import { oneScreen, resolveCfg, stepAt, stepsFor } from '../preview/resolve';

const PANEL_NAMES: Record<Panel, string> = { offer: 'Offer card', paywall: 'Paywall', plans: 'Plans', checkout: 'Checkout', success: 'Success' };

// the tab that goes with each screen in the preview
const panelForStep = (step: string, cur: Panel, viewer: Viewer, layout: Layout): Panel | null => {
  // the same everywhere, so no tab has anything for them
  if (step === 'Add card' || step === 'Sign up') return null;
  // with a card on file the pop-up has the plans and the payment, so either tab fits
  if (step === 'Checkout' && hasCard(viewer) && layout === 'modal') return cur === 'checkout' ? cur : 'paywall';
  return ({ 'Offer card': 'offer', Profile: 'plans', Paywall: 'paywall', Checkout: 'checkout', Success: 'success' } as Record<string, Panel>)[step];
};

function sub(scope: Scope) {
  if (scope === 'default') return 'Every initiator starts from these. A change here reaches all of them, except where one has its own.';
  if (scope === 'profile') return 'The plans members can change to on Manage Membership.';
  return initiator(scope)!.where;
}

function TitleSwitch() {
  const scope = useStore((s) => s.scope);
  const go = useStore((s) => s.go);
  return (
    <h1 tabIndex={-1} id="page-title">
    <label className="title-switch" title="Switch to another initiator">
      <span>{scope === 'default' ? 'Default settings' : scopeName(scope)}</span>
      <select value={scope} onChange={(e) => go('editor', e.target.value as Scope)} aria-label="Switch to another initiator">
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

// ---------- pop-up or one of the drawers, the first thing on the Paywall tab ----------
const LAYOUTS: { value: Layout; hint: string }[] = [
  { value: 'modal', hint: 'Opens in the middle' },
  { value: 'drawer', hint: 'Text on top' },
  { value: 'split', hint: 'Text left, plans right' },
];
function LayoutPic({ kind }: { kind: Layout }) {
  return (
    <svg viewBox="0 0 96 60" aria-hidden>
      <rect width="96" height="60" rx="5" className="lp-page" />
      <rect x="9" y="8" width="38" height="3" rx="1.5" className="lp-line" />
      <rect x="9" y="14" width="58" height="2" rx="1" className="lp-line" />
      {kind === 'split' ? (
        <g>
          <path d="M0 30h96v25a5 5 0 0 1-5 5H5a5 5 0 0 1-5-5z" className="lp-pw" />
          <rect x="8" y="37" width="22" height="3" rx="1.5" className="lp-ink" />
          <rect x="8" y="42" width="16" height="3" rx="1.5" className="lp-ink" />
          <rect x="8" y="48" width="12" height="2" rx="1" className="lp-ink" />
          <rect x="38" y="36" width="15" height="10" rx="1.5" className="lp-ink" />
          <rect x="55.5" y="36" width="15" height="10" rx="1.5" className="lp-ink" />
          <rect x="73" y="36" width="15" height="10" rx="1.5" className="lp-ink" />
          <rect x="38" y="49" width="50" height="4" rx="1.5" className="lp-ink" />
        </g>
      ) : kind === 'drawer' ? (
        <g>
          <path d="M0 26h96v29a5 5 0 0 1-5 5H5a5 5 0 0 1-5-5z" className="lp-pw" />
          <rect x="34" y="31" width="28" height="3" rx="1.5" className="lp-ink" />
          <rect x="28" y="38" width="12" height="9" rx="1.5" className="lp-ink" />
          <rect x="42" y="38" width="12" height="9" rx="1.5" className="lp-ink" />
          <rect x="56" y="38" width="12" height="9" rx="1.5" className="lp-ink" />
          <rect x="30" y="51" width="36" height="3" rx="1.5" className="lp-ink" />
        </g>
      ) : (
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

function WhatPeopleSee() {
  const s = useSetting('paywall.layout');
  const traffic = useSetting('rollout.traffic');
  const setPv = useStore((s) => s.setPv);
  const cur = (s.value as Layout) || 'modal';
  const n = Number(traffic.value);
  return (
    <>
      <div className={cx('f', s.mine && 'is-changed', s.variant && 'in-variant')} data-key="paywall.layout" data-help="paywall.layout">
        <fieldset className="ctl" disabled={s.locked}>
          <div className="layouts" role="group" aria-label="What people see">
            {LAYOUTS.map((l) => (
              <button
                key={l.value}
                type="button"
                aria-pressed={l.value === cur}
                className={cx(l.value === cur && 'is-on')}
                onClick={() => {
                  s.set(l.value);
                  showField('paywall.layout');
                  // on a phone both drawers stack, so left and right only show on a computer
                  if (l.value === 'split') setPv({ device: 'desktop' });
                }}
              >
                <LayoutPic kind={l.value} />
                <span>
                  <b>{LAYOUT_NAMES[l.value]}</b>
                  <small>{l.hint}</small>
                </span>
              </button>
            ))}
          </div>
        </fieldset>
        {cur === 'split' && <p className="f-hint">On phones the text goes on top of the plans.</p>}
      </div>
      {/* a version shares the people who already see the pop-up, so the number stays out of it */}
      {cur === 'modal' && !s.variant && (
        <div className="f" data-key="rollout.traffic" data-help="rollout.traffic">
          <div className={cx('f is-row', traffic.mine && 'is-changed')}>
            <span className="f-label">Pop-up shown to</span>
            <span className="f-side">
              <Mark k="rollout.traffic" label="Pop-up shown to" />
              <fieldset className="ctl" disabled={traffic.locked}>
                <span className="pct">
                  <input className="i" type="number" min={0} max={100} step={5} value={n} onChange={(e) => traffic.set(Math.max(0, Math.min(100, Number(e.target.value) || 0)))} aria-label="Pop-up shown to" />
                  <i>%</i>
                </span>
              </fieldset>
            </span>
          </div>
          {n < 100 && <p className="f-hint">{n === 0 ? 'Nobody sees the pop-up yet. Everyone sees the drawer.' : `The other ${100 - n}% see the drawer.`}</p>}
        </div>
      )}
    </>
  );
}

// The test is about the whole initiator, so it sits above the tabs: the versions as a list, with the share of everyone each one gets, and one button to compare them
function TestCard({ scope }: { scope: InitiatorId }) {
  const d = useDraft();
  const t = testFor(d, scope);
  const canEdit = useCanEdit();
  const variant = useStore((s) => s.variant);
  const setVariant = useStore((s) => s.setVariant);
  const setTestOpen = useStore((s) => s.setTestOpen);
  const createTest = useStore((s) => s.createTest);
  const setPv = useStore((s) => s.setPv);
  if (!t)
    return canEdit ? (
      <Card
        title="A/B test"
        className="is-test"
        help="test"
        aside={
          <button type="button" className="link" onClick={() => createTest(scope)}>
            Start a test
          </button>
        }
      >
        <p className="t-sub">{AB_CHECKOUT ? 'Try the old flow against one or more new ones, from paywall to success.' : 'Try the paywall people see today against one or more new ones.'}</p>
      </Card>
    ) : null;
  const cur = variant ?? 'a';
  const reach = testReach(d, scope);
  return (
    <Card
      title={
        <>
          A/B test
          <em className={cx('pill', t.status === 'live' && 'is-live')}>{t.status === 'live' ? (t.started ? 'Live' : 'Starts on publish') : 'Draft'}</em>
        </>
      }
      className="is-test"
      help="test"
      aside={
        canEdit && (
          <button type="button" className="link" onClick={() => setTestOpen(true)}>
            Edit test
          </button>
        )
      }
    >
      <p className="t-sub">
        “{t.name}”. Pick a version, then change {AB_CHECKOUT ? 'anything in Paywall, Checkout or Success' : CHECKOUT ? 'its paywall. Checkout and Success are the same for all of them' : 'anything on its paywall'}.
      </p>
      <div className="versions" role="group" aria-label="Version you’re editing">
        {t.variants.map((v, i) => {
          const n = v.id === 'a' ? 0 : versionChanges(d, scope, v.id);
          return (
            <button key={v.id} type="button" aria-pressed={cur === v.id} className={cx('ver', `is-v${i}`, cur === v.id && 'is-on')} title={v.name} onClick={() => setVariant(v.id === 'a' ? null : v.id)}>
              <i className="vdot" />
              <span className="ver-name">
                {v.name}
                <small>
                  {LAYOUT_NAMES[get(d, scope, 'paywall.layout', v.id === 'a' ? null : v.id) as Layout]} ·{' '}
                  {v.id === 'a' ? 'as it is now' : n ? `${plural(n, 'change')}${AB_CHECKOUT ? ` in ${versionParts(d, scope, v.id).join(', ')}` : ''}` : 'no changes yet'}
                </small>
              </span>
              <span className="ver-split">{ofEveryone(v.split, reach)}%</span>
            </button>
          );
        })}
        {reach < 100 && (
          <p className="ver is-out">
            <i className="vdot" />
            <span className="ver-name">
              Drawer
              <small>Not in the test</small>
            </span>
            <span className="ver-split">{100 - reach}%</span>
          </p>
        )}
      </div>
      <p className="f-hint">Share of everyone who gets here.</p>
      <button type="button" className="cmp-btn" data-help="compare" onClick={() => setPv({ compare: true })}>
        <Fa icon={faTableColumns} size={13} />
        Compare side by side
      </button>
    </Card>
  );
}

// ---------- tabs ----------
// the link that skips the offer. It sits with whichever screen shows it
function SkipLink({ label = 'Close link for members' }: { label?: string }) {
  return (
    <Field k="checkout.dismiss" label={label}>
      {(v, set) => <Text value={v} set={set} />}
    </Field>
  );
}

// one field per text: it follows who the preview is on, so new people and members each keep their own
function TitleField({ member, membersOnly }: { member: boolean; membersOnly: boolean }) {
  const d = useDraft();
  const { scope, variant } = useSetting('paywall.title');
  const own = getStr(d, scope, 'paywall.upgradeTitle', variant);
  if (member)
    return (
      <Field key="member" k="paywall.upgradeTitle" label="Title" hint={membersOnly ? undefined : 'Only members see this one.'}>
        {(v, set) => <Text value={v} set={set} placeholder={getStr(d, scope, 'paywall.title', variant)} />}
      </Field>
    );
  return (
    <Field
      key="new"
      k="paywall.title"
      label="Title"
      hint={
        <>
          {own ? 'Members see a different one.' : 'Members see this one too.'}{' '}
          <button type="button" className="link" onClick={() => openField('paywall.upgradeTitle')}>
            {own ? 'Show it' : 'Give them their own'}
          </button>
        </>
      }
    >
      {(v, set) => <Text value={v} set={set} />}
    </Field>
  );
}

function PaywallTab({ joined }: { joined: boolean }) {
  const d = useDraft();
  const { scope, variant, value } = useSetting('paywall.layout');
  const skip = skipOnPaywall(d, scope, variant);
  // the close link is on this screen, but it belongs to the checkout settings
  const close = canChange('checkout.freeMember', !!variant);
  const membersOnly = scope === 'manageMembershipOffer';
  const member = isMember(useStore((s) => s.pv.viewer)) || membersOnly;
  return (
    <PlansEditor
      before={
        <>
          <Card title="What people see" aside={<Mark k="paywall.layout" label="What people see" />}>
            <WhatPeopleSee />
          </Card>
          <Card title="Text">
            <TitleField member={member} membersOnly={membersOnly} />
            {/* paying right there, this button and the close link aren't on the screen */}
            {!joined && (
              <Field k="paywall.cta" label="Button">
                {(v, set) => <Text value={v} set={set} />}
              </Field>
            )}
            <Field k="paywall.subtitle" label={value === 'drawer' ? 'Small line under the button' : 'Small line under the title'}>
              {(v, set) => <Text value={v} set={set} placeholder="Nothing" />}
            </Field>
            {/* the split drawer only has the X */}
            {!close ? null : member && skip ? (
              <SkipLink key="skip" label="Close link" />
            ) : (
              !member &&
              !joined &&
              value !== 'split' && (
                <Field key="free" k="checkout.freeMember" label="Close link">
                  {(v, set) => <Text value={v} set={set} />}
                </Field>
              )
            )}
          </Card>
        </>
      }
      after={joined && canChange('upgrade.cta', !!variant) && <MemberUpgrade member={member} />}
    />
  );
}

const Tokens = () => (
  <p className="tokens">
    <code>{'{discount}'}</code> <code>{'{plan}'}</code> <code>{'{currentPlan}'}</code> fill in for each person.
  </p>
);

// a member with a saved card upgrades on the screen that has the plans, so these only show with Express Checkout on
function MemberUpgrade({ member }: { member: boolean }) {
  if (!member)
    return (
      <Card title="When a member upgrades">
        <p className="f-hint">
          Only members see these texts.{' '}
          <button type="button" className="link" onClick={() => openField('upgrade.cta')}>
            Show them
          </button>
        </p>
      </Card>
    );
  return (
    <Card title="When a member upgrades">
      <Field k="upgrade.cta" label="Button">
        {(v, set) => <Text value={v} set={set} />}
      </Field>
      <Field k="upgrade.upgrading" label="While it works">
        {(v, set) => <Text value={v} set={set} />}
      </Field>
      <Field k="upgrade.credit" label="Credit line">
        {(v, set) => <Text value={v} set={set} />}
      </Field>
      <Field k="upgrade.dueToday" label="Due today line">
        {(v, set) => <Text value={v} set={set} />}
      </Field>
      <Tokens />
    </Card>
  );
}

function CheckoutTab() {
  const viewer = useStore((s) => viewerOn(s.scope, s.pv.viewer));
  return (
    <>
      <Card title="Payment">
        <Field k="checkout.methods" label="Payment methods" hint="Apple Pay shows in Safari, Google Pay in Chrome.">
          {(v, set) => <Methods value={(v as Method[]) ?? []} set={(x) => set(x)} />}
        </Field>
        <Field k="checkout.express" label="Apple Pay and Google Pay heading">
          {(v, set) => <Text value={v} set={set} />}
        </Field>
      </Card>
      {hasCard(viewer) && <MemberUpgrade member={isMember(viewer)} />}
    </>
  );
}

// what people see once they've paid: the message, and an upsell when it's on
function SuccessTab() {
  const d = useDraft();
  const { scope, variant } = useSetting('paywall.layout');
  const upsell = useSetting('upgrade.offer');
  const on = upsell.value !== false;
  // members upgrade, everyone else subscribes. Each one has its own message, and the upsell is for who just subscribed
  const subscribes = !isMember(useStore((s) => viewerOn(s.scope, s.pv.viewer)));
  return (
    <>
      <Card title="Message">
        {subscribes ? (
          <Field
            key="new"
            k="checkout.success"
            label="After subscribing"
            hint={
              <>
                Members see a different one.{' '}
                <button type="button" className="link" onClick={() => openField('upgrade.success')}>
                  Show it
                </button>
              </>
            }
          >
            {(v, set) => <Text value={v} set={set} />}
          </Field>
        ) : (
          <Field key="member" k="upgrade.success" label="After upgrading" hint={scope === 'manageMembershipOffer' ? 'Shows on the button.' : 'Shows on the button. Only members see this one.'}>
            {(v, set) => <Text value={v} set={set} />}
          </Field>
        )}
      </Card>
      {subscribes && (
        <Card title="Upsell" aside={<Mark k="upgrade.offer" label="Upsell" />}>
          <div className={cx('f', upsell.mine && 'is-changed', upsell.variant && 'in-variant')} data-key="upgrade.offer" data-help="upgrade.offer">
            <div className="f is-row">
              <span className="f-label">Offer an upgrade</span>
              <fieldset className="ctl" disabled={upsell.locked}>
                <Toggle
                  on={on}
                  set={(x) => {
                    upsell.set(x);
                    showField('upgrade.offer');
                  }}
                  name="Offer an upgrade"
                />
              </fieldset>
            </div>
            <p className="f-hint">{on ? 'Right after they subscribe, with the plans above theirs.' : 'People only see the message.'}</p>
          </div>
          {on && (
            <>
              <Field k="upgrade.offerHeading" label="Heading">
                {(v, set) => <Text value={v} set={set} />}
              </Field>
              <Field k="upgrade.offerLabel" label="Plan label">
                {(v, set) => <Text value={v} set={set} />}
              </Field>
              <Field k="upgrade.offerCta" label="Button">
                {(v, set) => <Text value={v} set={set} />}
              </Field>
              {!skipOnPaywall(d, scope, variant) && <SkipLink label="Close link" />}
              <Tokens />
            </>
          )}
        </Card>
      )}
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
  const scheduled = useStore((s) => s.scheduled);
  const setPublishOpen = useStore((s) => s.setPublishOpen);
  const isInit = scope !== 'default' && scope !== 'profile';
  const t = isInit ? testFor(d, scope) : undefined;
  const v = t && variant && variant !== 'a' ? variant : null;
  const vName = v ? t!.variants.find((x) => x.id === v)?.name : '';
  const viewer = viewerOn(scope, pv.viewer);
  const cfg = resolveCfg(d, scope, v);
  const steps = stepsFor(scope, cfg, viewer) as string[];
  const stepName = steps[Math.min(pv.step, steps.length - 1)];
  const changed = changedKeys(d, scope, v);
  // with a saved card in the pop-up people pay on the paywall, so there's no Checkout tab and its texts for members move over
  const joined = scope !== 'profile' && oneScreen(cfg.layout, viewer);
  const tabs = panelsFor(scope, v).filter((p) => !(joined && p === 'checkout'));
  const tab = tabs.includes(panel) ? panel : 'paywall';

  // Another version or layout can have other screens, or the same ones in another order: stay on the one you were on.
  // Someone without an account starts on the plans, with the sign up one click away
  const was = useRef({ scope, viewer, step: pv.step, name: stepName, list: steps.join() });
  useLayoutEffect(() => {
    const w = was.current;
    const same = w.viewer === viewer && w.step === pv.step && w.list !== steps.join();
    const to = w.scope !== scope ? (viewer === 'anon' && pv.step === 0 ? steps.indexOf('Paywall') : -1) : same ? stepAt(steps, w.name) : -1;
    const step = to >= 0 ? to : pv.step;
    was.current = { scope, viewer, step, name: steps[Math.min(step, steps.length - 1)], list: steps.join() };
    if (step !== pv.step) setPv({ step });
  });

  // clicking through the preview moves the panel to the matching tab. Switching who you see keeps the tab
  const lastViewer = useRef(viewer);
  useEffect(() => {
    if (lastViewer.current !== viewer) {
      lastViewer.current = viewer;
      return;
    }
    const p = panelForStep(stepName, panel, viewer, cfg.layout);
    if (p && p !== panel && tabs.includes(p)) setPanel(p);
  }, [stepName, viewer]); // eslint-disable-line react-hooks/exhaustive-deps

  const soon = scheduledIn(scheduled, scope);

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
          {soon.map((x) => (
            <button key={x.id} type="button" className="snote" onClick={() => setPublishOpen(true)}>
              {x.running ? `Scheduled values are live. They end ${dayTime(x.until!)}.` : `New values go live here ${dayTime(x.at)}.`} <u>See them</u>
            </button>
          ))}
          {(changed.length > 0 || v) && <OverridesCard scope={scope} keys={changed} v={v} vName={vName} />}
          {AB && isInit && <TestCard scope={scope as InitiatorId} />}

          {tabs.length > 1 && (
            <nav className="tabs" aria-label="Parts of the flow" data-help="tabs">
              {tabs.map((p) => {
                const dirty = changed.some((k) => panelFor(d, scope, k, v) === p || (joined && p === 'paywall' && needsCard(k)));
                return (
                  <button key={p} type="button" aria-current={tab === p || undefined} className={cx(tab === p && 'is-on')} onClick={() => openTab(p)}>
                    {PANEL_NAMES[p]}
                    {dirty && <i className={cx('dot', v && 'is-variant')} />}
                  </button>
                );
              })}
            </nav>
          )}

          <div className="panel-body">
            {tab === 'offer' && <OfferCards />}
            {tab === 'paywall' && <PaywallTab joined={joined} />}
            {tab === 'plans' && <PlansEditor />}
            {tab === 'checkout' && <CheckoutTab />}
            {tab === 'success' && <SuccessTab />}
          </div>

        </aside>
      </div>
    </div>
  );
}

