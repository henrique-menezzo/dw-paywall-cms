import { useEffect, useState } from 'react';
import { LAYOUT_NAMES, scopeName, type Layout, type PlanId, type Scope } from '../data';
import { changes, get, getPlans, hasCard, isMember, same, shortDate, testFor, useDraft, useStore, viewerOn, withCard, type Change, type Draft, type Viewer } from '../store';
import { memberOn, whereItShows } from '../focus';
import { resolveCfg, stepAt, stepsFor } from '../preview/resolve';
import { diffKeys, pickedFirst } from '../preview/spots';
import { Pane, type Side } from './Pane';
import { Bar, CardSwitch, Steps, Who, paying } from './PreviewPanel';
import { plural } from './Overrides';
import { cx, useCanEdit, useModal } from './Setting';

const place = (s: Scope) => (s === 'default' ? 'Default settings' : scopeName(s));

// A test changes nothing until it splits people, so its first other version stands for it
const versionOf = (d: Draft, scope: Scope) => testFor(d, scope)?.variants.find((x) => x.id !== 'a')?.id ?? null;

// what really looks different: an override that repeats Default is no change for the people who see it
const seen = (a: Draft, b: Draft) => changes({ ...b, published: a }).filter((c) => !c.key || !same(get(a, c.place, c.key), get(b, c.place, c.key)));

// what the picked setting said on that side. Publishing says a test "starts"; here it's just there or not
function valueOn(c: Change | undefined, i: number, d: Draft): string {
  if (!c) return '';
  if (c.scope !== 'tests' || c.before.includes('%')) return i ? c.after : c.before;
  const t = testFor(d, c.place);
  return t ? `Test ${t.status}` : 'No test';
}

// every publish, side by side with what's live, and the way back to it
export function History({ id }: { id: string }) {
  const draft = useDraft();
  const history = useStore((s) => s.history);
  const live = useStore((s) => s.published);
  const here = useStore((s) => (s.route === 'editor' ? s.scope : null));
  const { closeHistory, openHistory, restore, setPublishOpen } = useStore.getState();
  const canEdit = useCanEdit();
  const modal = useModal(closeHistory);
  const mine = changes({ ...draft, published: live }).length;
  const old = history.slice(1);
  const isDraft = id === 'draft' && mine > 0;
  const rel = isDraft ? undefined : (old.find((x) => x.id === id) ?? old[0]);

  // always the older one on the left
  const a = isDraft ? live : rel ? rel.snap : live;
  const b = isDraft ? draft : live;
  const list = seen(a, b);
  const places = [...new Set(list.map((c) => c.place))];
  const first = Math.max(0, list.findIndex((c) => c.place === here));
  const [at, setAt] = useState(first);
  const cur = list[Math.min(at, list.length - 1)];

  const pick = (next: string) => {
    openHistory(next);
    setAt(-1);
  };
  // a new version opens on the place you came from, or on its first change
  useEffect(() => {
    if (at < 0) setAt(first);
  }, [at, first]);

  const row = (key: string, title: string, sub: string) => {
    const on = isDraft ? key === 'draft' : key === rel?.id;
    return (
      <li key={key} className={cx('hs-item', on && 'is-on')}>
        <button type="button" className="hs-v" aria-pressed={on} onClick={() => pick(key)}>
          <b>{title}</b>
          <span>{sub}</span>
        </button>
        {on && (
          <div className="hs-changes">
            {!list.length && <p>Looks the same as what’s live.</p>}
            {places.map((p) => (
              <section key={p}>
                <h4>{place(p)}</h4>
                {list.map(
                  (c, i) =>
                    c.place === p && (
                      <button key={i} type="button" className={cx(c === cur && 'is-on')} aria-pressed={c === cur} onClick={() => setAt(i)}>
                        {c.label}
                      </button>
                    ),
                )}
              </section>
            ))}
          </div>
        )}
      </li>
    );
  };

  return (
    <dialog className="fs hs" {...modal} aria-label="History">
      <Sides
        key={isDraft ? 'draft' : rel?.id}
        cur={cur}
        list={list}
        a={{ name: isDraft ? 'Live now' : (rel?.at ?? 'Live now'), d: a, v: null }}
        b={{ name: isDraft ? 'Your changes' : 'Live now', d: b, v: null }}
        back={here ? 'Back to editing' : 'Back'}
        onClose={closeHistory}
      >
        <nav className="hs-side" aria-label="Versions">
          <ol className="hs-list">
            {mine > 0 && row('draft', 'Your changes', `${plural(mine, 'change')} to publish`)}
            <li className="hs-item is-live">
              <p className="hs-v">
                <b>
                  {history[0].at} <em>Live now</em>
                </b>
                <span>{[history[0].by, history[0].note].filter(Boolean).join(' · ')}</span>
              </p>
            </li>
            {old.map((x) => row(x.id, x.at, [x.by, x.note].filter(Boolean).join(' · ')))}
          </ol>
          {canEdit && isDraft && (
            <div className="hs-act">
              <button
                type="button"
                className="btn is-dark"
                onClick={() => {
                  closeHistory();
                  setPublishOpen(true);
                }}
              >
                Publish {plural(mine, 'change')}
              </button>
            </div>
          )}
          {canEdit && rel && list.length > 0 && (
            <div className="hs-act">
              <button type="button" className="btn is-dark" onClick={() => restore(rel.id)}>
                Go back to {shortDate(rel.at)}
              </button>
              {places.length > 1 && cur && (
                <button type="button" className="link" onClick={() => restore(rel.id, cur.place)}>
                  Only {place(cur.place)}
                </button>
              )}
              <p>
                {mine > 0 && `Your unpublished ${mine === 1 ? 'change' : 'changes'} will be replaced. `}
                Nothing goes live until you publish.
              </p>
            </div>
          )}
        </nav>
      </Sides>
    </dialog>
  );
}

// ---------- the two previews ----------
function Sides({ cur, list, a, b, back, onClose, children }: { cur?: Change; list: Change[]; a: Side; b: Side; back: string; onClose: () => void; children: React.ReactNode }) {
  const scope: Scope = cur?.place ?? 'default';
  const [view, setView] = useState<{ viewer: Viewer; cur: PlanId; screen: string }>({ viewer: 'new', cur: 'insider', screen: 'Paywall' });
  const test = cur?.scope === 'tests';
  const device = useStore((s) => s.pv.device);
  const sides = [a, b].map((s) => {
    const v = test ? versionOf(s.d, scope) : null;
    return { ...s, v, cfg: resolveCfg(s.d, scope, v) };
  });
  const viewer = viewerOn(scope, view.viewer);
  const plan = isMember(viewer) ? memberOn(sides[1].cfg, view.cur) : view.cur;

  // go to the screen where the picked change shows
  const id = cur ? `${cur.where}|${cur.label}` : '';
  useEffect(() => {
    if (!cur) return;
    const offer = cur.scope === 'offers';
    const key = cur.key ?? (test ? [...diffKeys(sides[0].d, sides[1].d, scope, sides[0].v, sides[1].v)][0] : undefined);
    const want = offer ? { step: 'Offer card' } : key ? whereItShows(key, viewer, sides[1].d, scope, sides[1].v) : {};
    setView((x) => ({ ...x, viewer: ('viewer' in want && want.viewer) || x.viewer, screen: want.step ?? 'Paywall' }));
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // screens are matched by name: a pop-up and a drawer don't have the same ones
  const steps = sides.map((s) => stepsFor(scope, s.cfg, viewer) as string[]);
  const base = steps[0].length > steps[1].length ? steps[0] : steps[1];
  const on = Math.max(0, stepAt(base, view.screen));
  const keys = diffKeys(sides[0].d, sides[1].d, scope, sides[0].v, sides[1].v);
  const lists = sides.map((s) => getPlans(s.d, scope, s.v));
  const offers = list.some((c) => c.scope === 'offers') && scope === 'manageMembershipOffer';
  const marks = new Set<string>();
  keys.forEach((k) => {
    const w = whereItShows(k, viewer, sides[1].d, scope, sides[1].v);
    if (w.step && (!w.viewer || w.viewer === viewer)) marks.add(base[stepAt(base, w.step)]);
  });
  if (offers) marks.add('Offer card');
  return (
    <>
      <Bar title="History" back={back} onClose={onClose}>
        <Who scope={scope} viewer={viewer} cur={plan} set={(x) => setView((y) => ({ ...y, ...x }))} />
      </Bar>
      <div className="hs-body">
        {children}
        <div className="hs-main">
          <div className={cx('hs-cols', `is-${device}`)}>
            {sides.map((s, i) => (
              <Pane
                key={i}
                side={s}
                value={valueOn(cur, i, s.d) || LAYOUT_NAMES[s.cfg.layout as Layout]}
                scope={scope}
                viewer={viewer}
                cur={plan}
                step={Math.max(0, stepAt(steps[i], base[on]))}
                onStep={(n) => setView((x) => ({ ...x, screen: steps[i][n] }))}
                keys={keys}
                plans={[...lists[i].filter((p) => !lists[1 - i].includes(p)), ...pickedFirst(keys, s.cfg, viewer, plan)]}
                offers={offers ? s.d.offers.filter((o) => !same(o, sides[1 - i].d.offers.find((y) => y.id === o.id))).map((o) => o.id) : []}
                focus={cur?.key}
                at={id}
              />
            ))}
          </div>
          <div className="fs-foot">
            <Steps steps={base} on={on} viewer={viewer} set={(i) => setView((x) => ({ ...x, screen: base[i] }))} marks={marks} />
            {viewer !== 'anon' && paying(base[on]) && <CardSwitch on={hasCard(viewer)} set={(x) => setView((y) => ({ ...y, viewer: withCard(viewer, x), screen: 'Checkout' }))} />}
          </div>
        </div>
      </div>
    </>
  );
}
