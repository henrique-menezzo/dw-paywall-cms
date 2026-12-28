import { useState } from 'react';
import { faChevronDown, faXmark } from '@fortawesome/free-solid-svg-icons';
import { Fa } from './Icon';
import { Plain, Toggle, cx, useModal } from './Setting';
import { get, ofEveryone, same, testFor, testReach, versionChanges, useDraft, useStore } from '../store';
import { LAYOUT_NAMES, type InitiatorId, type Layout } from '../data';

export function TestDialog({ scope }: { scope: InitiatorId }) {
  const d = useDraft();
  const t = testFor(d, scope);
  const close = () => useStore.getState().setTestOpen(false);
  const editTest = useStore((s) => s.editTest);
  const setSplit = useStore((s) => s.setSplit);
  const evenSplit = useStore((s) => s.evenSplit);
  const addVariant = useStore((s) => s.addVariant);
  const removeVariant = useStore((s) => s.removeVariant);
  const endTest = useStore((s) => s.endTest);
  const deleteTest = useStore((s) => s.deleteTest);
  const setVariant = useStore((s) => s.setVariant);
  const say = useStore((s) => s.say);
  const [ending, setEnding] = useState(false);
  const [keep, setKeep] = useState('a');
  const modal = useModal(close);
  if (!t) return null;
  const reach = testReach(d, scope);
  const total = t.variants.reduce((a, v) => a + v.split, 0);
  const running = t.status === 'live' && !!t.started;
  // the old flow against new ones: each version can open its own way
  const now = get(d, scope, 'paywall.layout') as Layout;
  const opensAs = (id: string, l: Layout) => {
    editTest(t.id, {
      variants: t.variants.map((v) => {
        if (v.id !== id) return v;
        const { 'paywall.layout': _, ...rest } = v.values;
        return { ...v, values: same(l, now) ? rest : { ...rest, 'paywall.layout': l } };
      }),
    });
    // the preview behind follows
    setVariant(id);
  };
  const rename = (id: string, name: string) => editTest(t.id, { variants: t.variants.map((v) => (v.id === id ? { ...v, name } : v)) });
  return (
    <dialog className="md" {...modal} aria-labelledby="md-t">
      <div className="md-dim" onClick={close} />
      <div className="md-box">
        <header className="md-head">
          <h3 id="md-t">{ending ? 'End the test' : 'Edit test'}</h3>
          <button type="button" className="icon-btn" onClick={close} aria-label="Close">
            <Fa icon={faXmark} size={16} />
          </button>
        </header>

        {ending ? (
          <>
            <p className="md-text">Pick what everyone gets from now on.</p>
            <div className="radios">
              {t.variants.map((v, i) => (
                <button key={v.id} type="button" aria-pressed={keep === v.id} className={cx('radio', keep === v.id && 'is-on')} onClick={() => setKeep(v.id)}>
                  <i className={`vdot is-v${i}`} />
                  <span>
                    <b>{v.name}</b>
                    <small>{v.id === 'a' ? 'The initiator stays as it is' : `Its ${versionChanges(d, scope, v.id)} ${versionChanges(d, scope, v.id) === 1 ? 'change moves' : 'changes move'} to the initiator`}</small>
                  </span>
                </button>
              ))}
            </div>
            <footer className="md-foot">
              <button type="button" className="btn is-plain" onClick={() => setEnding(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn is-dark"
                onClick={() => {
                  const name = t.variants.find((v) => v.id === keep)?.name;
                  endTest(keep === 'a' ? null : keep);
                  say(keep === 'a' ? 'Test ended. Everyone gets the original once you publish.' : `Test ended. ${name} is now what this initiator shows. Publish to make it live.`);
                }}
              >
                End test
              </button>
            </footer>
          </>
        ) : (
          <>
            <Plain label="Name">
              <input className="i" value={t.name} onChange={(e) => editTest(t.id, { name: e.target.value })} />
            </Plain>
            {running ? (
              <p className="md-text">
                <span className="live-dot" /> Live since {t.started}
              </p>
            ) : (
              <div className="f is-row">
                <span className="f-label">Start it when I publish</span>
                <Toggle on={t.status === 'live'} set={(on) => editTest(t.id, { status: on ? 'live' : 'draft' })} />
              </div>
            )}
            <Plain label="Who gets what" hint={reach < 100 ? `The test runs on the ${reach}% who see the pop-up. The other ${100 - reach}% see the drawer.` : undefined}>
              <div className="split-bar">
                {t.variants.map((v, i) => (
                  <i key={v.id} className={`is-v${i}`} style={{ width: `${(v.split / Math.max(total, 100)) * 100}%` }} />
                ))}
              </div>
              <div className={cx('vrows', reach < 100 && 'has-share', t.variants.length > 2 && 'has-x')}>
                <div className="vrow is-head" aria-hidden>
                  <i />
                  <span>Version</span>
                  <span>Opens as</span>
                  <span>Share</span>
                  {reach < 100 && <span>Of everyone</span>}
                </div>
                {t.variants.map((v, i) => (
                  <div key={v.id} className="vrow">
                    <i className={`vdot is-v${i}`} />
                    <input className="i" value={v.name} onChange={(e) => rename(v.id, e.target.value)} aria-label="Version name" />
                    {v.id === 'a' ? (
                      <span className="vnow" title="What this initiator opens today">
                        {LAYOUT_NAMES[now]}
                      </span>
                    ) : (
                      <label className="sel">
                        <select value={(v.values['paywall.layout'] as Layout) ?? now} onChange={(e) => opensAs(v.id, e.target.value as Layout)} aria-label={`${v.name} opens as`}>
                          {(Object.keys(LAYOUT_NAMES) as Layout[]).map((l) => (
                            <option key={l} value={l}>
                              {LAYOUT_NAMES[l]}
                            </option>
                          ))}
                        </select>
                        <Fa icon={faChevronDown} size={11} />
                      </label>
                    )}
                    <span className="pct">
                      <input className="i" type="number" min={0} max={100} value={v.split} onChange={(e) => setSplit(v.id, Number(e.target.value))} aria-label={`${v.name} share`} />
                      <i>%</i>
                    </span>
                    {reach < 100 && <small>{ofEveryone(v.split, reach)}%</small>}
                    {v.id !== 'a' && t.variants.length > 2 && (
                      <button type="button" className="icon-btn" aria-label={`Remove ${v.name}`} onClick={() => removeVariant(v.id)}>
                        <Fa icon={faXmark} size={12} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <div className="vtools">
                {t.variants.length < 4 && (
                  <button type="button" className="link" onClick={addVariant}>
                    Add a version
                  </button>
                )}
                <button type="button" className="link" onClick={evenSplit}>
                  Split evenly
                </button>
                <span className={cx('vtotal', total !== 100 && 'is-bad')}>{total === 100 ? 'Adds up to 100%' : `Adds up to ${total}%, it has to be 100%`}</span>
              </div>
            </Plain>
            <footer className="md-foot">
              {running ? (
                <button type="button" className="link is-quiet" onClick={() => setEnding(true)}>
                  End test
                </button>
              ) : (
                <button
                  type="button"
                  className="link is-quiet"
                  onClick={deleteTest}
                >
                  Delete test
                </button>
              )}
              <button type="button" className="btn is-dark" onClick={close}>
                Done
              </button>
            </footer>
          </>
        )}
      </div>
    </dialog>
  );
}
