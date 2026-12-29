import { useEffect } from 'react';
import { faClockRotateLeft, faLock, faXmark } from '@fortawesome/free-solid-svg-icons';
import { Fa } from './Icon';
import { cx, Seg, useCanEdit, useModal } from './Setting';
import { plural } from './Overrides';
import { openField } from '../focus';
import { changes, dayTime, issues, toField, useDraft, useStore, whenError, type Change, type Scheduled } from '../store';

export function useChanges() {
  const d = useDraft();
  const published = useStore((s) => s.published);
  return changes({ ...d, published });
}

// next to the title on every page: the changes waiting to go live, and the history of the place you're in
export function PublishButton() {
  const n = useChanges().length;
  const d = useDraft();
  const open = useStore((s) => s.setPublishOpen);
  const openHistory = useStore((s) => s.openHistory);
  const inside = useStore((s) => s.route === 'editor');
  const canEdit = useCanEdit();
  const soon = useStore((s) => s.scheduled).length;
  const errs = issues(d).filter((i) => i.level === 'error').length;
  return (
    <div className="pub-wrap" data-help="publish-bar">
      {!canEdit && (
        <p className="ro">
          <b>
            <Fa icon={faLock} size={11} /> View only
          </b>
          <span>Ask an admin for access to make changes.</span>
        </p>
      )}
      {canEdit && !n && !soon && <p className="pub-live">All changes are live</p>}
      {canEdit && errs > 0 && <span className="pub-err">{errs} to fix</span>}
      {canEdit && soon > 0 && (
        <button type="button" className="pub" onClick={() => open(true)}>
          {soon} scheduled
        </button>
      )}
      {inside && (
        <button type="button" className="pub" data-help="history" onClick={() => openHistory()}>
          <Fa icon={faClockRotateLeft} size={13} /> History
        </button>
      )}
      {canEdit && n > 0 && (
        <button type="button" className="btn is-dark" onClick={() => open(true)}>
          Publish {plural(n, 'change')}
        </button>
      )}
    </div>
  );
}

function group(list: Change[]) {
  const m = new Map<string, Change[]>();
  for (const c of list) m.set(c.where, [...(m.get(c.where) ?? []), c]);
  return [...m.entries()];
}

function Changes({ list }: { list: Change[] }) {
  return (
    <>
      {group(list).map(([where, cs]) => (
        <section key={where} className="dr-group">
          <h4>{where}</h4>
          {cs.map((c, i) => (
            <div key={i} className="dr-change">
              <b>{c.label}</b>
              <span>
                <s>{c.before}</s> → {c.after}
              </span>
            </div>
          ))}
        </section>
      ))}
    </>
  );
}

// right away, or on a date. The end is optional: when it comes, the values from before return
function When() {
  const when = useStore((s) => s.when);
  const setWhen = useStore((s) => s.setWhen);
  const err = whenError(when);
  const min = toField(Date.now());
  return (
    <section className="dr-when">
      <Seg
        value={when.later ? 'later' : 'now'}
        set={(x) => setWhen({ later: x === 'later' })}
        options={[
          { value: 'now', label: 'Publish now' },
          { value: 'later', label: 'Schedule' },
        ]}
      />
      {!when.later ? (
        <p className="dr-note">These go live on dailywire.com about a minute after you publish.</p>
      ) : (
        <>
          <div className="dr-dates">
            <label>
              <span>Starts</span>
              <input className="i" type="datetime-local" min={min} value={when.at} onChange={(e) => setWhen({ at: e.target.value })} />
            </label>
            <label>
              <span>Ends (optional)</span>
              <input className="i" type="datetime-local" min={when.at || min} value={when.until} onChange={(e) => setWhen({ until: e.target.value })} />
            </label>
          </div>
          {err ? <p className="warn">{err}</p> : <p className="dr-note">{when.until ? 'When it ends, the values you have today come back on their own.' : 'With no end, they stay until someone changes them.'} Times are in your time zone.</p>}
        </>
      )}
    </section>
  );
}

function ScheduledItem({ x }: { x: Scheduled }) {
  const edit = useStore((s) => s.editSchedule);
  const cancel = useStore((s) => s.cancelSchedule);
  return (
    <div className="dr-soon">
      <div className="dr-soon-h">
        <p>
          <b>{x.running ? 'Live now' : dayTime(x.at)}</b>
          <span>
            {plural(x.list.length, 'change')} by {x.by}. {x.until ? `Ends ${dayTime(x.until)}.` : 'No end date.'}
          </span>
        </p>
        {!x.running && (
          <button type="button" className="link" onClick={() => edit(x.id)}>
            Edit
          </button>
        )}
        <button type="button" className="link is-quiet" onClick={() => cancel(x.id)}>
          {x.running ? 'End now' : 'Cancel'}
        </button>
      </div>
      <details>
        <summary>See the changes</summary>
        <Changes list={x.list} />
      </details>
    </div>
  );
}

export function PublishDrawer() {
  const d = useDraft();
  const list = useChanges();
  const close = () => useStore.getState().setPublishOpen(false);
  const publish = useStore((s) => s.publish);
  const discard = useStore((s) => s.discard);
  const go = useStore((s) => s.go);
  const openHistory = useStore((s) => s.openHistory);
  const scheduled = useStore((s) => s.scheduled);
  const schedule = useStore((s) => s.schedule);
  const when = useStore((s) => s.when);
  const canEdit = useCanEdit();
  const all = issues(d);
  const errs = all.filter((i) => i.level === 'error');
  const warns = all.filter((i) => i.level === 'warn');
  const modal = useModal(close);
  return (
    <dialog className="dr" {...modal} aria-labelledby="dr-t">
      <div className="dr-dim" onClick={close} />
      <aside className="dr-sheet">
        <header className="dr-head">
          <h3 id="dr-t">{!list.length && scheduled.length ? 'Scheduled' : 'Publish'}</h3>
          <button type="button" className="icon-btn" onClick={close} aria-label="Close">
            <Fa icon={faXmark} size={18} />
          </button>
        </header>
        <div className="dr-body">
          {list.length > 0 && canEdit && <When />}
          {[...errs, ...warns].map((i, n) => (
            <button
              key={n}
              type="button"
              className={cx('dr-issue', i.level === 'error' ? 'is-error' : 'is-warn')}
              onClick={() => {
                close();
                go('editor', i.scope);
                // once the page is there, open the field to fix
                if (i.key)
                  setTimeout(() => {
                    useStore.getState().setVariant(i.v ?? null);
                    openField(i.key!);
                  });
              }}
            >
              {i.text}
            </button>
          ))}
          {!list.length && !scheduled.length && <p className="dr-note">All changes are live.</p>}
          {list.length > 0 && (
            <button type="button" className="link dr-see" onClick={() => openHistory('draft')}>
              See before and after
            </button>
          )}
          <Changes list={list} />
          {scheduled.length > 0 && (
            <section className="dr-group">
              {list.length > 0 && <h4>Scheduled</h4>}
              {scheduled.map((x) => (
                <ScheduledItem key={x.id} x={x} />
              ))}
            </section>
          )}
        </div>
        {list.length > 0 && canEdit && (
          <footer className="dr-foot">
            <button type="button" className="btn is-plain" onClick={discard}>
              Discard all
            </button>
            <button type="button" className="btn is-dark" disabled={errs.length > 0 || !!whenError(when)} onClick={when.later ? schedule : publish}>
              {errs.length ? `Fix ${errs.length} first` : `${when.later ? 'Schedule' : 'Publish'} ${plural(list.length, 'change')}`}
            </button>
          </footer>
        )}
      </aside>
    </dialog>
  );
}

export function Toast() {
  const toast = useStore((s) => s.toast);
  const undo = useStore((s) => s.undo);
  const say = useStore((s) => s.say);
  const undoLast = useStore((s) => s.undoLast);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => say(null), undo ? 10000 : 4200);
    return () => clearTimeout(t);
  }, [toast, undo, say]);
  // always in the page, so screen readers hear what lands in it
  return (
    <div className={toast ? 'toast' : undefined} role="status">
      {toast && <span>{toast}</span>}
      {toast && undo && (
        <button type="button" className="toast-undo" onClick={undoLast}>
          Undo
        </button>
      )}
    </div>
  );
}
