import { useEffect } from 'react';
import { faXmark } from '@fortawesome/free-solid-svg-icons';
import { Fa } from './Icon';
import { cx, useModal } from './Setting';
import { changes, issues, useDraft, useStore, type Change } from '../store';

export function useChanges() {
  const d = useDraft();
  const published = useStore((s) => s.published);
  return changes({ ...d, published });
}

export function PublishButton() {
  const n = useChanges().length;
  const d = useDraft();
  const open = useStore((s) => s.setPublishOpen);
  const errs = issues(d).filter((i) => i.level === 'error').length;
  if (!n)
    return (
      <button type="button" className="pub is-done" onClick={() => open(true)}>
        All changes are live
      </button>
    );
  return (
    <div className="pub-wrap">
      {errs > 0 && <span className="pub-err">{errs} to fix</span>}
      <button type="button" className="btn is-dark" onClick={() => open(true)}>
        Publish {n} {n === 1 ? 'change' : 'changes'}
      </button>
    </div>
  );
}

function group(list: Change[]) {
  const m = new Map<string, Change[]>();
  for (const c of list) m.set(c.where, [...(m.get(c.where) ?? []), c]);
  return [...m.entries()];
}

export function PublishDrawer() {
  const d = useDraft();
  const list = useChanges();
  const close = () => useStore.getState().setPublishOpen(false);
  const publish = useStore((s) => s.publish);
  const discard = useStore((s) => s.discard);
  const go = useStore((s) => s.go);
  const history = useStore((s) => s.history);
  const all = issues(d);
  const errs = all.filter((i) => i.level === 'error');
  const warns = all.filter((i) => i.level === 'warn');
  const modal = useModal(close);
  return (
    <dialog className="dr" {...modal} aria-labelledby="dr-t">
      <div className="dr-dim" onClick={close} />
      <aside className="dr-sheet">
        <header className="dr-head">
          <h3 id="dr-t">{list.length ? 'Publish' : 'History'}</h3>
          <button type="button" className="icon-btn" onClick={close} aria-label="Close">
            <Fa icon={faXmark} size={18} />
          </button>
        </header>
        <div className="dr-body">
          {list.length > 0 && <p className="dr-note">These go live on dailywire.com about a minute after you publish.</p>}
          {[...errs, ...warns].map((i, n) => (
            <button
              key={n}
              type="button"
              className={cx('dr-issue', i.level === 'error' ? 'is-error' : 'is-warn')}
              onClick={() => {
                close();
                go('editor', i.scope);
                if (i.plan) useStore.getState().focusPlan(i.plan);
              }}
            >
              {i.text}
            </button>
          ))}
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
          <section className="dr-history">
            <h4>Published before</h4>
            {history.map((h, i) => (
              <p key={i}>
                {h.at}
                <span>
                  {h.by}
                  {h.count ? `, ${h.count} ${h.count === 1 ? 'change' : 'changes'}` : ''}
                </span>
              </p>
            ))}
          </section>
        </div>
        {list.length > 0 && (
          <footer className="dr-foot">
            <button type="button" className="btn is-plain" onClick={discard}>
              Discard all
            </button>
            <button type="button" className="btn is-dark" disabled={errs.length > 0} onClick={publish}>
              {errs.length ? `Fix ${errs.length} first` : `Publish ${list.length} ${list.length === 1 ? 'change' : 'changes'}`}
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
