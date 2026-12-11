import { useState } from 'react';
import { faXmark } from '@fortawesome/free-solid-svg-icons';
import { Fa } from './Icon';
import { Plain, Seg, Toggle, cx, useModal } from './Setting';
import { partsFor, testFor, versionChanges, useDraft, useStore } from '../store';
import { PARTS, type InitiatorId, type TestPart } from '../data';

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
  const say = useStore((s) => s.say);
  const createTest = useStore((s) => s.createTest);
  const setPanel = useStore((s) => s.setPanel);
  const [ending, setEnding] = useState(false);
  const [keep, setKeep] = useState('a');
  const modal = useModal(close);
  const parts = partsFor(scope);
  // a new test starts by picking the one part it changes
  if (!t)
    return (
      <dialog className="md" {...modal} aria-labelledby="md-t">
        <div className="md-dim" onClick={close} />
        <div className="md-box">
          <header className="md-head">
            <h3 id="md-t">What do you want to test?</h3>
            <button type="button" className="icon-btn" onClick={close} aria-label="Close">
              <Fa icon={faXmark} size={16} />
            </button>
          </header>
          <p className="md-sub">Pick one part. The rest stays the same for every version, so you’ll know what made the difference.</p>
          <div className="radios">
            {parts.map((p) => (
              <button key={p} type="button" className="radio" onClick={() => createTest(scope, p)}>
                <span>
                  <b>{PARTS[p].name}</b>
                  <small>{PARTS[p].what}</small>
                </span>
              </button>
            ))}
          </div>
        </div>
      </dialog>
    );
  const total = t.variants.reduce((a, v) => a + v.split, 0);
  const running = t.status === 'live' && !!t.started;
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
                    <small>{v.id === 'a' ? 'The entry point stays as it is' : `Its ${versionChanges(d, scope, v.id)} ${versionChanges(d, scope, v.id) === 1 ? 'change moves' : 'changes move'} to the entry point`}</small>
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
                  say(keep === 'a' ? 'Test ended. Everyone gets the original once you publish.' : `Test ended. ${name} is now the entry point. Publish to make it live.`);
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
            <Plain label="What it changes" hint={running ? 'A live test keeps the part it started with.' : PARTS[t.part].what + '.'}>
              {running ? (
                <p className="md-part">{PARTS[t.part].name}</p>
              ) : (
                <Seg<TestPart>
                  value={t.part}
                  set={(part) => {
                    editTest(t.id, { part });
                    setPanel(part);
                  }}
                  options={parts.map((p) => ({ value: p, label: PARTS[p].name }))}
                />
              )}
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
            <Plain label="Who gets what">
              <div className="split-bar">
                {t.variants.map((v, i) => (
                  <i key={v.id} className={`is-v${i}`} style={{ width: `${(v.split / Math.max(total, 100)) * 100}%` }} />
                ))}
              </div>
              <div className="vrows">
                {t.variants.map((v, i) => (
                  <div key={v.id} className="vrow">
                    <i className={`vdot is-v${i}`} />
                    {v.id === 'a' ? <b>Original</b> : <input className="i" value={v.name} onChange={(e) => rename(v.id, e.target.value)} aria-label="Version name" />}
                    <span className="pct">
                      <input className="i" type="number" min={0} max={100} value={v.split} onChange={(e) => setSplit(v.id, Number(e.target.value))} aria-label={`${v.name} share`} />
                      <i>%</i>
                    </span>
                    {v.id !== 'a' && t.variants.length > 2 ? (
                      <button type="button" className="icon-btn" aria-label={`Remove ${v.name}`} onClick={() => removeVariant(v.id)}>
                        <Fa icon={faXmark} size={12} />
                      </button>
                    ) : (
                      <span className="icon-btn is-empty" />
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
