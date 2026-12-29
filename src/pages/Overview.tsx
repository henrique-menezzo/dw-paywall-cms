import { useState } from 'react';
import { faChevronDown, faChevronRight } from '@fortawesome/free-solid-svg-icons';
import { Fa } from '../components/Icon';
import { Crumbs, liveDiscounts } from '../components/Page';
import { OverrideList, plural } from '../components/Overrides';
import { PublishButton } from '../components/Publish';
import { cx } from '../components/Setting';
import { AB, HOME, INITIATORS, LAYOUT_NAMES, scopeName, type Layout, type Scope } from '../data';
import { seeChange } from '../focus';
import { changedKeys, dayTime, get, scheduledIn, testFor, useDraft, useStore, type Draft } from '../store';

function Discounts({ d, scope }: { d: Draft; scope: Scope }) {
  const list = liveDiscounts(d, scope);
  if (!list.length) return <span className="ov-muted">Full price</span>;
  return (
    <span className="ov-discs">
      {list.map((x) => (
        <span key={x.code + x.name} className={cx('ov-disc', x.bad && 'is-bad')} title={x.plans.join(', ')}>
          {x.code} · {x.name.replace(' off', '')}
        </span>
      ))}
    </span>
  );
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
        <Discounts d={d} scope={scope} />
        <span>
          {keys.length ? (
            <button type="button" className="ovr-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
              <i className="dot" />
              {plural(keys.length, 'override')}
              <Fa icon={faChevronDown} size={9} />
            </button>
          ) : (
            <span className="ov-muted">Same as Default</span>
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
        <Discounts d={d} scope="default" />
        <span />
        <Fa icon={faChevronRight} size={12} className="ov-chev" />
      </button>

      <div className="ov-list" data-help="initiators">
        <div className="ov-row is-head">
          <span>Initiator</span>
          <span>Opens as</span>
          <span>Discount</span>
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
