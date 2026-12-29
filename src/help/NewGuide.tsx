import { useState } from 'react';
import { CmsModal, Hint } from './Dialog';
import { useAuthored } from './authored';
import { starterGuide, type Start } from './authoring';
import { TOPICS, topicById } from './topics';
import { go } from './router';

const STARTS: { key: Start; title: string; sub: string }[] = [
  { key: 'outline', title: 'A basic outline', sub: 'Four steps to fill in: open the initiator, make the change, check the preview, publish.' },
  { key: 'blank', title: 'A blank guide', sub: 'One empty step. Add the rest as you go.' },
  { key: 'paste', title: 'Paste a doc', sub: 'Already written somewhere? Paste it as it is. Steps are optional.' },
];

/** Same window as the CMS's own Create Movie: pick the topic, name the guide, choose how to start. */
export function NewGuide({ topic: at, onClose }: { topic?: string | null; onClose: () => void }) {
  const saveDraft = useAuthored((s) => s.saveDraft);
  const [topic, setTopic] = useState(at && topicById(at) ? at : '');
  const [title, setTitle] = useState('');
  const [start, setStart] = useState<Start>('outline');

  const create = () => {
    const g = starterGuide(topic, title.trim(), start);
    saveDraft(g);
    go(`/help/write/${g.id}`);
  };

  return (
    <CmsModal
      title="New Guide"
      sub="Pick the topic it goes in. People find it there, here and under the question mark."
      onClose={onClose}
      width={780}
      foot={
        <>
          <button className="cb is-outline" onClick={onClose}>
            Cancel
          </button>
          <button className="cb is-dark" disabled={!topic || !title.trim()} onClick={create}>
            Create Guide
          </button>
        </>
      }
    >
      <label className="cm-field">
        <span className="cm-label">
          Topic <i>*</i>
        </span>
        <select required className="cm-input ng-select" value={topic} onChange={(e) => setTopic(e.target.value)} autoFocus={!topic}>
          <option value="" disabled>
            Choose a topic
          </option>
          {TOPICS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>

      <label className="cm-field">
        <span className="cm-label">
          Title <i>*</i>
        </span>
        <input className="cm-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Set up a Black Friday offer" autoFocus={!!topic} />
        <Hint>Say what people will get done, like “Add a discount.”</Hint>
      </label>

      <div className="cm-field">
        <span className="cm-label">Start with</span>
        <div className="ng-starts" role="radiogroup">
          {STARTS.map((o) => (
            <button key={o.key} role="radio" aria-checked={start === o.key} className={'ng-start' + (start === o.key ? ' is-on' : '')} onClick={() => setStart(o.key)}>
              <span className="ng-radio" aria-hidden="true" />
              <span>
                <b>{o.title}</b>
                <span>{o.sub}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </CmsModal>
  );
}
