import { faChevronRight, faHashtag, faPen, faPlus } from '@fortawesome/free-solid-svg-icons';
import { Fa } from '../components/Icon';
import { PageBar } from '../components/Shell';
import { HOME } from '../data';
import { allGuides, countOf, fmtDate, guideById, guideName, guideSummary, guidesIn, topicOf } from './guides';
import { useAuthored, useAuthoredVersion } from './authored';
import { NewGuide } from './NewGuide';
import { TOPICS, topicById, type Topic as TopicType } from './topics';
import { setParam, type Route } from './router';
import { DocsNav } from './DocsNav';

const POPULAR = ['change-a-paywall', 'discounts', 'copy-overrides', 'publish'];

function GuideRows({ ids }: { ids: string[] }) {
  return (
    <ul className="dh-rows">
      {ids.map((id) => {
        const guide = guideById(id)!;
        return (
          <li key={id}>
            <a href={`#/help/${id}`}>
              <span className="dh-row-t">
                <b>{guide.title}</b>
                <span>{guideName(guide)}</span>
              </span>
              <span className="dh-row-date">Updated {fmtDate(guide.updated)}</span>
              <Fa icon={faChevronRight} size={10} className="dh-row-chev" />
            </a>
          </li>
        );
      })}
    </ul>
  );
}

function AskLine() {
  return (
    <p className="dh-ask">
      Can’t find what you need?
      <button>
        <Fa icon={faHashtag} size={11} />
        Ask in #cms-help
      </button>
    </p>
  );
}

/** Help Library home and topic pages, laid out like Linear Docs: one white surface, docs nav, cards. */
export function Library({ route }: { route: Route }) {
  useAuthoredVersion();
  const cat = route.q.get('cat');
  const group = cat ? topicById(cat) : undefined;
  return (
    <div className="c-page">
      <PageBar crumbs={group ? [{ label: 'Help Library', to: '/help' }, { label: group.name }] : [{ label: 'Help Library' }]} howto={false}>
        <button className="ge-publish is-new" onClick={() => setParam('new', '1')}>
          <Fa icon={faPlus} size={11} />
          New guide
        </button>
      </PageBar>
      <div className="docs">
        <DocsNav active={group ? 'cat:' + group.id : 'home'} />
        <div className="dh">{group ? <Topic g={group} /> : <Home />}</div>
      </div>
      {route.q.get('new') && (
        <NewGuide
          topic={cat}
          onClose={() => {
            setParam('new', null);
          }}
        />
      )}
    </div>
  );
}

/** Guides someone started and hasn't published yet. Only shows when there are some. */
function Drafts() {
  const drafts = useAuthored((s) => s.drafts);
  const savedAt = useAuthored((s) => s.savedAt);
  const ids = Object.keys(drafts).sort((a, b) => (savedAt[b] ?? 0) - (savedAt[a] ?? 0));
  if (!ids.length) return null;
  return (
    <section className="dh-sec">
      <h2>Your drafts</h2>
      <ul className="dh-rows">
        {ids.map((id) => {
          const d = drafts[id];
          return (
            <li key={id}>
              <a href={`#/help/write/${id}`}>
                <span className="dh-row-t">
                  <b>{d.title.trim() || 'Untitled guide'}</b>
                  <span>
                    {topicById(d.topic)?.name} · {d.sections.length ? countOf(d.sections.length, 'step') : 'Text only'}
                  </span>
                </span>
                <span className="ge-chip">Draft</span>
                <Fa icon={faPen} size={11} className="dh-row-chev" />
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Home() {
  const recent = allGuides()
    .sort((a, b) => b.updated.localeCompare(a.updated))
    .slice(0, 4);
  return (
    <>
      <header className="dh-head">
        <h1>Help Library</h1>
        <p>How-to guides for {HOME}. The question mark at the top of each page opens the same guides.</p>
      </header>
      <Drafts />
      <section className="dh-sec">
        <h2>Popular</h2>
        <div className="dh-cards">
          {POPULAR.map((id) => {
            const guide = guideById(id)!;
            const g = topicOf(guide);
            return (
              <a key={id} className="dc" href={`#/help/${id}`}>
                <span className="dc-top">
                  <Fa icon={g.icon} size={18} />
                </span>
                <span className="dc-body">
                  <b>{guide.title}</b>
                  <span>{guideSummary(guide)}</span>
                </span>
              </a>
            );
          })}
        </div>
      </section>
      <section className="dh-sec">
        <h2>Browse by topic</h2>
        <div className="dh-cards">
          {TOPICS.map((g) => (
            <button key={g.id} className="dc" onClick={() => setParam('cat', g.id)}>
              <span className="dc-top">
                <Fa icon={g.icon} size={18} />
              </span>
              <span className="dc-body">
                <b>{g.name}</b>
                <span>{g.blurb}</span>
              </span>
            </button>
          ))}
        </div>
      </section>
      <section className="dh-sec">
        <h2>Recently updated</h2>
        <GuideRows ids={recent.map((g) => g.id)} />
      </section>
      <AskLine />
    </>
  );
}

function Topic({ g }: { g: TopicType }) {
  const list = guidesIn(g.id);
  return (
    <>
      <header className="dh-head">
        <p className="dh-kicker">
          <Fa icon={g.icon} size={13} />
          {countOf(list.length, 'guide')}
        </p>
        <h1>{g.name}</h1>
        <p>{g.blurb}</p>
      </header>
      <section className="dh-sec is-first">
        <GuideRows ids={list.map((x) => x.id)} />
      </section>
      <AskLine />
    </>
  );
}
