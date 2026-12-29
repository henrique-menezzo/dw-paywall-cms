import { Fragment } from 'react';
import { faHandPointer, faLocationCrosshairs } from '@fortawesome/free-solid-svg-icons';
import { faLightbulb } from '@fortawesome/free-regular-svg-icons';
import { Fa } from '../components/Icon';
import type { Block, Guide, Section, Shot } from './guides';
import { isHere } from './place';
import { slugify } from './topics';
import { useStore } from '../store';
import type { Chapter, Frame } from './Walkthrough';

export function Rich({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((p, i) => (p.startsWith('**') ? <b key={i}>{p.slice(2, -2)}</b> : <Fragment key={i}>{p}</Fragment>))}
    </>
  );
}

const shotsOf = (s: Section) => s.blocks.flatMap((b) => (b.t === 'shots' ? b.shots : []));
export const sectionFrames = (s: Section): Frame[] => shotsOf(s).map((x) => ({ src: x.src, caption: x.alt }));
export function guideFrames(g: Guide): { frames: Frame[]; chapters: Chapter[] } {
  const frames: Frame[] = [];
  const chapters: Chapter[] = [];
  g.sections.forEach((s) => {
    const f = sectionFrames(s);
    if (!f.length) return;
    chapters.push({ title: s.title, frame: frames.length });
    frames.push(...f);
  });
  return { frames, chapters };
}

function Shots({ shots, compact }: { shots: Shot[]; compact?: boolean }) {
  const open = useStore((s) => s.openLightbox);
  if (compact)
    return (
      <div className="g-thumbs">
        {shots.map((s, i) => (
          <button key={s.src} className="g-thumb" onClick={() => open(shots, i)} aria-label={`Enlarge: ${s.alt}`}>
            <img src={s.src} alt={s.alt} width={s.w} height={s.h} />
          </button>
        ))}
      </div>
    );
  const s0 = shots[0];
  return (
    <div className="g-shots">
      <figure style={s0.w ? { maxWidth: Math.round(s0.w / 2) } : undefined}>
        <button onClick={() => open(shots, 0)} aria-label={`Enlarge: ${s0.alt}`}>
          <img src={s0.src} alt={s0.alt} width={s0.w} height={s0.h} />
          {shots.length > 1 && <span className="g-shots-n">1 of {shots.length}</span>}
        </button>
      </figure>
    </div>
  );
}


export const TONE: Record<'tip' | 'warn' | 'note', string> = { tip: 'Tip', warn: 'Heads up', note: 'Good to know' };

/** `anchor` gives sub-headings ids so the page's "On this page" can point at them. */
export function Blocks({
  blocks,
  compact,
  shotsAs = compact ? 'thumbs' : 'full',
  anchor,
  secKey,
}: {
  blocks: Block[];
  compact?: boolean;
  shotsAs?: 'full' | 'thumbs' | 'none';
  anchor?: string;
  secKey?: string;
}) {
  return (
    <div className={'g-blocks' + (compact ? ' is-compact' : '')}>
      {blocks.map((b, i) => {
        switch (b.t) {
          case 'p':
            return (
              <p key={i} className="g-p">
                <Rich text={b.text} />
              </p>
            );
          case 'h':
            return (
              <h3
                key={i}
                className="g-h"
                id={anchor ? `${anchor}--${slugify(b.text)}` : undefined}
                data-sec={anchor && secKey ? `${secKey}/${slugify(b.text)}` : undefined}
              >
                {b.text}
              </h3>
            );
          case 'steps':
            return (
              <ol key={i} className="g-steps">
                {b.items.map((it, j) => (
                  <li key={j}>
                    <Rich text={it} />
                  </li>
                ))}
              </ol>
            );
          case 'list':
            return (
              <ul key={i} className="g-list">
                {b.items.map((it, j) => (
                  <li key={j}>
                    <Rich text={it} />
                  </li>
                ))}
              </ul>
            );
          case 'defs':
            return (
              <dl key={i} className="g-defs">
                {b.items.map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            );
          case 'callout':
            return (
              <div key={i} className={`g-callout is-${b.tone}`}>
                {b.emoji ? <span className="g-emoji">{b.emoji}</span> : b.tone === 'tip' && <Fa icon={faLightbulb} size={14} />}
                <p>
                  {!b.emoji && <b>{TONE[b.tone]}. </b>}
                  {b.text}
                </p>
              </div>
            );
          case 'shots':
            return shotsAs === 'none' ? null : <Shots key={i} shots={b.shots} compact={shotsAs === 'thumbs'} />;
          case 'video':
            return b.src ? (
              <figure key={i} className="g-video">
                <video src={b.src} controls preload="metadata" />
              </figure>
            ) : null;
          case 'more':
            return (
              <details key={i} className="g-more">
                <summary>{b.title}</summary>
                <Blocks blocks={b.blocks} compact={compact} shotsAs={shotsAs} />
              </details>
            );
        }
      })}
    </div>
  );
}

/** "Take me there" when the step lives on another screen, "Show me" when it's on this one. */
export function WhereButton({ guide, section, variant = 'light' }: { guide: Guide; section: Section; variant?: 'light' | 'dark' | 'text' }) {
  const goThere = useStore((s) => s.goThere);
  // the screen can change under an open panel
  const here = useStore(() => !!section.where && isHere(section.where.to));
  if (!section.where) return null;
  return (
    <button className={`g-where is-${variant}`} onClick={() => goThere(section.where!, guide.id, section.id)}>
      <Fa icon={here ? faHandPointer : faLocationCrosshairs} size={13} />
      {here ? 'Show me on this screen' : 'Take me there'}
    </button>
  );
}
