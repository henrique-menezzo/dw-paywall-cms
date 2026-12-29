import { cx, useCanEdit, useDark } from './Setting';
import { fieldLabel, initiator, type Scope } from '../data';
import { get, parentValue, show, useDraft, useStore } from '../store';
import { ALL, openField, seeChange } from '../focus';

export const plural = (n: number, word: string) => `${n} ${n === 1 ? word : `${word}s`}`;

function ApplyButton({ scope }: { scope: Scope }) {
  const from = initiator(scope)?.id;
  const setApplyFrom = useStore((s) => s.setApplyFrom);
  if (!from) return null;
  return (
    <button type="button" className="link" data-help="apply" onClick={() => setApplyFrom(from)}>
      Apply to other initiators
    </button>
  );
}

// what each one changes: the default crossed out, then the value used here
export function OverrideList({ scope, keys, v = null, onPick, onReset }: { scope: Scope; keys: string[]; v?: string | null; onPick: (k: string) => void; onReset: (k: string) => void }) {
  const d = useDraft();
  const canEdit = useCanEdit();
  return (
    <ul className="ovr-list">
      {keys.map((k) => (
        <li key={k}>
          <button type="button" className="ovr-go" onClick={() => onPick(k)}>
            <b>{fieldLabel(k)}</b>
            <span>
              <s>{show(parentValue(d, scope, k, v), k)}</s> → {show(get(d, scope, k, v), k)}
            </span>
          </button>
          {canEdit && (
            <button type="button" className="link is-quiet" onClick={() => onReset(k)} aria-label={`Reset ${fieldLabel(k)}`}>
              Reset
            </button>
          )}
        </li>
      ))}
      {canEdit && initiator(scope) && (
        <li className="ovr-foot">
          <ApplyButton scope={scope} />
        </li>
      )}
    </ul>
  );
}

// top of the panel: every override, one line each. Clicking one shows it next to Default in the preview
export function OverridesCard({ scope, keys, v, vName }: { scope: Scope; keys: string[]; v: string | null; vName?: string }) {
  const d = useDraft();
  const diff = useStore((s) => s.pv.diff);
  const dark = useDark();
  const reset = useStore((s) => s.reset);
  const resetAll = useStore((s) => s.resetAll);
  const canEdit = useCanEdit();
  if (!keys.length)
    return (
      <p className={cx('ovr is-none', v && 'is-variant')} data-help="overrides">
        {v ? (
          <>
            <b>No changes in {vName} yet</b> {canEdit ? 'Edit anything below and only this version changes.' : ''}
          </>
        ) : (
          <>
            <b>No overrides</b> Everything here comes from Default.
          </>
        )}
      </p>
    );
  const all = keys.length > 1;
  return (
    <section className={cx('ovr', v && 'is-variant')} data-help="overrides">
      <header className="ovr-h">
        <div>
          <h2>{v ? `${plural(keys.length, 'change')} in ${vName}` : plural(keys.length, 'override')}</h2>
          <p>Click one to see what changed.</p>
        </div>
        {all && (
          <button type="button" className="ovr-see" aria-pressed={diff === ALL} onClick={() => seeChange(ALL)}>
            See all
          </button>
        )}
      </header>
      <ul className="ovr-rows">
        {keys.map((k) => {
          const on = diff === k;
          const now = show(get(d, scope, k, v), k, dark);
          return (
            <li key={k} className={cx(on && 'is-on')}>
              <button type="button" aria-pressed={on} title={`${show(parentValue(d, scope, k, v), k, dark)} → ${now}`} onClick={() => seeChange(k)}>
                <b>{fieldLabel(k)}</b>
                <span>{now}</span>
              </button>
              {on && canEdit && (
                <span className="ovr-do">
                  <button type="button" className="link" onClick={() => openField(k)} aria-label={`Edit ${fieldLabel(k)}`}>
                    Edit
                  </button>
                  <button type="button" className="link is-quiet" onClick={() => reset(k)} aria-label={`Reset ${fieldLabel(k)}`}>
                    Reset
                  </button>
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {canEdit && (all || (!v && initiator(scope))) && (
        <footer className="ovr-foot">
          {!v && <ApplyButton scope={scope} />}
          {all && (
            <button type="button" className="link is-quiet" onClick={resetAll}>
              Reset all
            </button>
          )}
        </footer>
      )}
    </section>
  );
}
