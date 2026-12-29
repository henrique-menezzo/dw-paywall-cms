import { useState, type ReactNode } from 'react';
import { faXmark } from '@fortawesome/free-solid-svg-icons';
import { Fa } from './Icon';
import { plural } from './Overrides';
import { cx, useModal } from './Setting';
import { applyEffect, changedKeys, same, show, useDraft, useStore } from '../store';
import { INITIATORS, fieldLabel, scopeName, type InitiatorId } from '../data';

function Tick({ on, set, label, note, more, off }: { on: boolean; set: (on: boolean) => void; label: string; note?: string; more?: string; off?: boolean }) {
  return (
    <li>
      <label className={cx('tick', off && 'is-off')}>
        <input type="checkbox" checked={on} disabled={off} onChange={(e) => set(e.target.checked)} />
        <b>{label}</b>
        {note && <small title={more}>{note}</small>}
      </label>
    </li>
  );
}

function Group({ title, all, set, children }: { title: string; all: boolean; set: (on: boolean) => void; children: ReactNode }) {
  return (
    <section className="ap-col" aria-label={title}>
      <header>
        <h4>{title}</h4>
        <button type="button" className="link is-quiet" onClick={() => set(!all)} aria-label={`${all ? 'Clear' : 'Select all'}: ${title}`}>
          {all ? 'Clear' : 'Select all'}
        </button>
      </header>
      <ul>{children}</ul>
    </section>
  );
}

// Copies what one initiator overrides to others, so the same edit isn't made twice
export function ApplyDialog({ from }: { from: InitiatorId }) {
  const d = useDraft();
  const published = useStore((s) => s.published);
  const close = () => useStore.getState().setApplyFrom(null);
  const apply = useStore((s) => s.applyOverrides);
  const modal = useModal(close);
  const keys = changedKeys(d, from);
  const mine = d.overrides[from] ?? {};
  // what was just edited is most likely what goes to the others
  const fresh = keys.filter((k) => !same(mine[k], published.overrides[from]?.[k]));
  const [picked, setPicked] = useState<string[]>(fresh.length ? fresh : keys);
  const [to, setTo] = useState<InitiatorId[]>([]);
  const flip = <T,>(xs: T[], x: T, on: boolean) => (on ? [...xs, x] : xs.filter((y) => y !== x));
  const now = keys.filter((k) => picked.includes(k));
  const others = INITIATORS.filter((i) => i.id !== from).map((i) => ({ ...i, fx: applyEffect(d, from, now, i.id) }));
  const open = others.filter((i) => i.fx.changes.length || !now.length);
  // one that has nothing left to get doesn't count
  const targets = open.filter((i) => to.includes(i.id));
  const note = ({ fx }: (typeof others)[number]) => {
    if (!now.length) return undefined;
    if (!fx.used.length) return now.length === 1 ? 'Doesn’t use it' : 'Doesn’t use these';
    if (!fx.changes.length) return 'Already the same';
    if (fx.replaces.length) return `Replaces ${plural(fx.replaces.length, 'override')}`;
    return fx.hidden.length ? `Doesn’t show ${fx.hidden.join(' or ')}` : undefined;
  };
  const ready = now.length > 0 && targets.length > 0;
  return (
    <dialog className="md" {...modal} aria-labelledby="ap-t">
      <div className="md-dim" onClick={close} />
      <div className="md-box ap">
        <header className="md-head">
          <h3 id="ap-t">Apply overrides to other initiators</h3>
          <button type="button" className="icon-btn" onClick={close} aria-label="Close">
            <Fa icon={faXmark} size={16} />
          </button>
        </header>
        <div className="ap-cols">
          <Group title={`From ${scopeName(from)}`} all={now.length === keys.length} set={(on) => setPicked(on ? keys : [])}>
            {keys.map((k) => (
              <Tick key={k} on={picked.includes(k)} set={(on) => setPicked(flip(picked, k, on))} label={fieldLabel(k)} note={show(mine[k], k)} />
            ))}
          </Group>
          <Group title="To" all={open.length > 0 && targets.length === open.length} set={(on) => setTo(on ? open.map((i) => i.id) : [])}>
            {others.map((i) => (
              <Tick key={i.id} on={targets.includes(i)} off={!open.includes(i)} set={(on) => setTo(flip(to, i.id, on))} label={i.name} note={note(i)} more={i.fx.replaces.map(fieldLabel).join(', ') || undefined} />
            ))}
          </Group>
        </div>
        <footer className="md-foot">
          <p className="ap-note">Nothing goes live until you publish.</p>
          <button type="button" className="btn is-plain" onClick={close}>
            Cancel
          </button>
          <button
            type="button"
            className="btn is-dark"
            disabled={!ready}
            onClick={() => {
              apply(from, now, targets.map((i) => i.id));
              close();
            }}
          >
            {ready ? `Apply ${plural(now.length, 'override')} to ${targets.length === 1 ? targets[0].name : `${targets.length} initiators`}` : 'Apply'}
          </button>
        </footer>
      </div>
    </dialog>
  );
}
