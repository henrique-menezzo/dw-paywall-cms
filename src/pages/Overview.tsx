import { faChevronRight } from '@fortawesome/free-solid-svg-icons';
import { Fa } from '../components/Icon';
import { Crumbs, liveDiscounts } from '../components/Page';
import { PublishButton } from '../components/Publish';
import { cx } from '../components/Setting';
import { INITIATORS, scopeName, type Scope, PARTS } from '../data';
import { changedKeys, get, testFor, useDraft, useStore, type Draft } from '../store';

function Discounts({ d, scope }: { d: Draft; scope: Scope }) {
  const list = liveDiscounts(d, scope);
  if (!list.length) return <span className="ov-muted">Full price</span>;
  return (
    <span className="ov-discs">
      {list.map((x) => (
        <span key={x.code + x.pct} className={cx('ov-disc', x.changed && 'is-changed', x.bad && 'is-bad')} title={x.plans.join(', ')}>
          {x.changed && <i />}
          {x.code} · {x.pct}%
        </span>
      ))}
    </span>
  );
}

function Row({ scope }: { scope: Scope }) {
  const d = useDraft();
  const go = useStore((s) => s.go);
  const profile = scope === 'profile';
  const native = !!get(d, scope, 'rollout.native');
  const traffic = Number(get(d, scope, 'rollout.traffic'));
  const off = !profile && (!native || traffic === 0);
  const n = changedKeys(d, scope).length;
  const t = !profile ? testFor(d, scope) : undefined;
  return (
    <a
      className={cx('ov-row', off && 'is-off')}
      href={`#/lifecycle-management/paywall/${scope}`}
      onClick={(e) => {
        // a plain click stays in the page; cmd-click opens a new tab
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        go('editor', scope);
      }}
    >
      <span className="ov-name">
        <b>{scopeName(scope)}</b>
        <small>{profile ? 'Plans on Manage Membership' : n ? `${n} ${n === 1 ? 'change' : 'changes'} from Default` : 'Same as Default'}</small>
      </span>
      <Discounts d={d} scope={scope} />
      <span className="ov-checkout">{profile ? '' : off ? 'Off' : traffic < 100 ? `On for ${traffic}%` : 'On'}</span>
      <span className="ov-test">{t && <em className={cx('pill', t.status === 'live' && 'is-live')}>{`${PARTS[t.part].name} test ${t.status === 'live' ? 'live' : 'draft'}`}</em>}</span>
      <Fa icon={faChevronRight} size={12} className="ov-chev" />
    </a>
  );
}

export function Overview() {
  const d = useDraft();
  const go = useStore((s) => s.go);
  const def = liveDiscounts(d, 'default');
  return (
    <div className="pg">
      <Crumbs />
      <header className="pg-head">
        <div>
          <h1>Paywall &amp; Checkout</h1>
          <p>What people see when they hit a paywall on the web.</p>
        </div>
        <PublishButton />
      </header>

      <button type="button" className="ov-default" onClick={() => go('editor', 'default')}>
        <span className="ov-name">
          <b>Default settings</b>
          <small>Every entry point starts from these</small>
        </span>
        <span className="ov-discs">
          {def.map((x) => (
            <span key={x.code} className="ov-disc">
              {x.code} · {x.pct}% <small>on {x.plans.join(' and ')}</small>
            </span>
          ))}
        </span>
        <Fa icon={faChevronRight} size={12} className="ov-chev" />
      </button>

      <div className="ov-list">
        <div className="ov-row is-head">
          <span>Entry point</span>
          <span>Discount</span>
          <span>Pay on the page</span>
          <span className="ov-legend">
            <i /> Changed from Default
          </span>
        </div>
        {INITIATORS.map((i) => (
          <Row key={i.id} scope={i.id} />
        ))}
        <Row scope="profile" />
      </div>
    </div>
  );
}
