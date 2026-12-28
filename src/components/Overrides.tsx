import { useState } from 'react';
import { faChevronDown } from '@fortawesome/free-solid-svg-icons';
import { Fa } from './Icon';
import { cx, useCanEdit } from './Setting';
import { fieldLabel, type Scope } from '../data';
import { get, parentValue, show, useDraft, useStore } from '../store';

export const plural = (n: number, word: string) => `${n} ${n === 1 ? word : `${word}s`}`;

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
    </ul>
  );
}

// top of the panel: how many, which ones, and the full list one click away
export function OverridesCard({ scope, keys, v, vName, onPick }: { scope: Scope; keys: string[]; v: string | null; vName?: string; onPick: (k: string) => void }) {
  const [open, setOpen] = useState(false);
  const reset = useStore((s) => s.reset);
  const resetAll = useStore((s) => s.resetAll);
  const canEdit = useCanEdit();
  if (!keys.length)
    return (
      <p className={cx('ovr is-none', v && 'is-variant')}>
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
  return (
    <section className={cx('ovr', v && 'is-variant', open && 'is-open')}>
      <button type="button" className="ovr-h" aria-expanded={open} onClick={() => setOpen(!open)}>
        <i className={cx('dot', v && 'is-variant')} />
        <b>{v ? `${plural(keys.length, 'change')} in ${vName}` : plural(keys.length, 'override')}</b>
        <span>{!open && keys.map(fieldLabel).join(', ')}</span>
        <Fa icon={faChevronDown} size={11} />
      </button>
      {open && (
        <>
          <OverrideList scope={scope} keys={keys} v={v} onPick={onPick} onReset={reset} />
          {canEdit && keys.length > 1 && (
            <button type="button" className="link is-quiet ovr-all" onClick={resetAll}>
              Reset all
            </button>
          )}
        </>
      )}
    </section>
  );
}
