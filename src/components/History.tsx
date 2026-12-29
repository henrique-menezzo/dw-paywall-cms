import { useEffect, useRef, useState } from 'react';
import { LAYOUT_NAMES, scopeName, type Layout, type PlanId, type Scope } from '../data';
import { changes, get, getPlans, isMember, placeChanges, same, shortDate, testFor, useDraft, useStore, versionsOf, viewerOn, type Change, type Draft, type Person, type Viewer } from '../store';
import { memberOn, whereItShows, whoSees } from '../focus';
import { resolveCfg, stepAt, stepsFor } from '../preview/resolve';
import { diffKeys, pickedFirst } from '../preview/spots';
import { Pane, type Side } from './Pane';
import { Bar, Steps, Who, cardOn, within } from './PreviewPanel';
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

// the versions of the place you're in, side by side with what's live, and the way back to one.
// 'draft' is everything you changed and haven't published, wherever it is
export function History({ id }: { id: string }) {
  const draft = useDraft();
  const history = useStore((s) => s.history);
  const live = useStore((s) => s.published);
  const here = useStore((s) => (s.route === 'editor' ? s.scope : null));
  const { closeHistory, openHistory, restore, setPublishOpen } = useStore.getState();
  const canEdit = useCanEdit();
  const modal = useModal(closeHistory);
  const mine = changes({ ...draft, published: live }).length;
  const versions = versionsOf(history, here ?? 'default');
  const old = versions.slice(1);
  const mineHere = placeChanges(live, draft, here ?? 'default').length > 0;
  const isDraft = id === 'draft' && mine > 0;
  const rel = isDraft ? undefined : (old.find((x) => x.ids.includes(id)) ?? old[0]);

  // always the older one on the left
  const a = isDraft ? live : rel ? rel.snap : live;
  const b = isDraft ? draft : live;
  const list = isDraft ? seen(a, b) : placeChanges(a, b, here ?? 'default');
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
                {isDraft && <h4>{place(p)}</h4>}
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
        at={here ?? 'default'}
        cur={cur}
        list={list}
        a={{ name: isDraft ? 'Live now' : (rel?.at ?? 'Live now'), d: a, v: null }}
        b={{ name: isDraft ? 'Your changes' : 'Live now', d: b, v: null }}
        title={isDraft ? 'Your changes' : `${place(here ?? 'default')} history`}
        back={here ? 'Back to editing' : 'Back'}
        onClose={closeHistory}
      >
        <nav className="hs-side" aria-label="Versions">
          <ol className="hs-list">
            {mine > 0 && row('draft', 'Your changes', `${plural(mine, 'change')} to publish`)}
            <li className="hs-item is-live">
              <p className="hs-v">
                <b>
                  {versions[0].at} <em>Live now</em>
                </b>
                <span>{[versions[0].by, versions[0].note].filter(Boolean).join(' · ')}</span>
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
              <button type="button" className="btn is-dark" onClick={() => restore(rel.id, here ?? 'default')}>
                Go back to {shortDate(rel.at)}
              </button>
              <p>
                {here && here !== 'default' ? `Only ${scopeName(here)} goes back. ` : 'Every initiator goes back with it, except where one has its own. '}
                {mineHere && 'Your unpublished changes here will be replaced. '}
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
const pick = (): Person => {
  const { back, viewer, cur } = useStore.getState().pv;
  return back ?? { viewer, cur };
};
function Sides({ at, cur, list, a, b, title, back, onClose, children }: { at: Scope; cur?: Change; list: Change[]; a: Side; b: Side; title: string; back: string; onClose: () => void; children: React.ReactNode }) {
  const scope: Scope = cur?.place ?? at;
  const [view, setView] = useState<{ viewer: Viewer; cur: PlanId; screen: string }>(() => ({ ...pick(), screen: 'Paywall' }));
  // who you picked. A change they don't see borrows someone else, and the next one goes back to them
  const you = useRef<Person>(pick());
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
    const want = offer || !key ? { ...you.current, step: offer ? 'Offer card' : undefined } : whoSees(key, you.current, sides[1].d, scope, sides[1].v);
    setView({ viewer: want.viewer, cur: want.cur, screen: want.step ?? 'Paywall' });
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
      <Bar title={title} back={back} onClose={onClose}>
        <Who scope={scope} viewer={viewer} cur={plan} popup={sides.some((s) => get(s.d, scope, 'paywall.layout', s.v) === 'modal')} set={(x) => {
          you.current = { viewer: x.viewer ?? viewer, cur: x.cur ?? plan };
          setView((y) => ({ ...y, ...x, screen: cardOn(viewer, x.viewer) || (x.viewer && y.screen === 'Add card') ? 'Checkout' : y.screen }));
        }} />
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
                onStep={(n) => within(n, steps[i]) && setView((x) => ({ ...x, screen: steps[i][n] }))}
                keys={keys}
                plans={[...lists[i].filter((p) => !lists[1 - i].includes(p)), ...pickedFirst(keys, s.cfg, viewer, plan)]}
                offers={offers ? s.d.offers.filter((o) => !same(o, sides[1 - i].d.offers.find((y) => y.id === o.id))).map((o) => o.id) : []}
                focus={cur?.key}
                at={id}
              />
            ))}
          </div>
          <div className="fs-foot">
            <Steps steps={base} on={on} set={(i) => setView((x) => ({ ...x, screen: base[i] }))} marks={marks} />
          </div>
        </div>
      </div>
    </>
  );
}
