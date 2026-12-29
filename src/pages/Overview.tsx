import { useState } from 'react';
import { faChevronDown, faChevronRight } from '@fortawesome/free-solid-svg-icons';
import { Fa } from '../components/Icon';
import { Crumbs } from '../components/Page';
import { OverrideList, plural } from '../components/Overrides';
import { PublishButton } from '../components/Publish';
import { cx } from '../components/Setting';
import { AB, HOME, INITIATORS, LAYOUT_NAMES, hasOffer, offerName, plan, scopeName, type Discount, type Layout, type PlanId, type Scope } from '../data';
import { seeChange } from '../focus';
import { changedKeys, dayTime, get, getPlans, getStr, scheduledIn, testFor, useDraft, useStore, type Draft } from '../store';

// which plans it shows, in order, and what's off for someone without a subscription
function Plans({ d, scope }: { d: Draft; scope: Scope }) {
  const list = getPlans(d, scope);
  const name = (id: PlanId) => {
    const off = scope === 'profile' || scope === 'manageMembershipOffer' ? null : (get(d, scope, `plan.${id}.discount`) as Discount | null);
    return `${getStr(d, scope, `plan.${id}.title`) || plan(id).name}${hasOffer(off) ? ` (${offerName(off)})` : ''}`;
  };
  return <span className="ov-plans">{list.length ? list.map(name).join(', ') : 'No plans'}</span>;
}

function opensAs(d: Draft, scope: Scope) {
  const l = get(d, scope, 'paywall.layout') as Layout;
  const n = Number(get(d, scope, 'rollout.traffic'));
  return l === 'modal' && n < 100 ? `${LAYOUT_NAMES.modal} for ${n}%` : LAYOUT_NAMES[l];
}

function Row({ scope }: { scope: Scope }) {
  const d = useDraft();
  const go = useStore((s) => s.go);
  const resetIn = useStore((s) => s.resetIn);
  const soon = scheduledIn(useStore((s) => s.scheduled), scope)[0];
  const [open, setOpen] = useState(false);
  const profile = scope === 'profile';
  const keys = changedKeys(d, scope);
  const t = AB && !profile ? testFor(d, scope) : undefined;
  return (
    <div className={cx('ov-item', open && keys.length > 0 && 'is-open')}>
      <div className="ov-row">
        <span className="ov-name">
          <a
            href={`#/lifecycle/paywalls/${scope}`}
            onClick={(e) => {
              // a plain click stays in the page; cmd-click opens a new tab
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
              e.preventDefault();
              go('editor', scope);
            }}
          >
            {scopeName(scope)}
          </a>
          {profile && <small>Plans on Manage Membership</small>}
          {soon && <small>{soon.running ? `Scheduled values end ${dayTime(soon.until!)}` : `New values go live ${dayTime(soon.at)}`}</small>}
          {t && <em className={cx('pill', t.status === 'live' && 'is-live')}>{`Test ${t.status === 'live' ? 'live' : 'draft'}`}</em>}
        </span>
        <span>{profile ? '' : opensAs(d, scope)}</span>
        <Plans d={d} scope={scope} />
        <span>
          {keys.length ? (
            <button type="button" className="ovr-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
              <i className="dot" />
              {plural(keys.length, 'override')}
              <Fa icon={faChevronDown} size={9} />
            </button>
          ) : (
            <span className="ov-muted">None</span>
          )}
        </span>
        <Fa icon={faChevronRight} size={12} className="ov-chev" />
      </div>
      {open && keys.length > 0 && (
        <OverrideList
          scope={scope}
          keys={keys}
          onPick={(k) => {
            go('editor', scope);
            seeChange(k);
          }}
          onReset={(k) => resetIn(scope, [k])}
        />
      )}
    </div>
  );
}

export function Overview() {
  const d = useDraft();
  const go = useStore((s) => s.go);
  return (
    <div className="pg">
      <Crumbs />
      <header className="pg-head">
        <div>
          <h1>{HOME}</h1>
          <p>What people see when they hit a paywall on the web.</p>
        </div>
        <PublishButton />
      </header>

      <button type="button" className="ov-default ov-row" data-help="default-settings" onClick={() => go('editor', 'default')}>
        <span className="ov-name">
          <b>Default settings</b>
          <small>Every initiator starts from these</small>
        </span>
        <span>{opensAs(d, 'default')}</span>
        <Plans d={d} scope="default" />
        <span />
        <Fa icon={faChevronRight} size={12} className="ov-chev" />
      </button>

      <div className="ov-list" data-help="initiators">
        <div className="ov-row is-head">
          <span>Initiator</span>
          <span>Opens as</span>
          <span>Plans</span>
          <span>Overrides</span>
        </div>
        {INITIATORS.map((i) => (
          <Row key={i.id} scope={i.id} />
        ))}
        <Row scope="profile" />
      </div>
    </div>
  );
}
