import { useEffect, type ReactNode } from 'react';
import { faXmark } from '@fortawesome/free-solid-svg-icons';
import { Fa } from '../components/Icon';
import { useStore } from '../store';

/** CMS dialog, as in the real Create Movie window. */
export function CmsModal({
  title,
  sub,
  onClose,
  children,
  foot,
  width = 860,
}: {
  title: string;
  sub?: string;
  onClose: () => void;
  children: ReactNode;
  foot: ReactNode;
  width?: number;
}) {
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !useStore.getState().lightbox && !useStore.getState().palette) onClose();
    };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, [onClose]);
  return (
    <div className="cm-scrim">
      <div className="cm" role="dialog" aria-modal="true" aria-label={title} style={{ width }}>
        <header className="cm-head">
          <div>
            <h2>{title}</h2>
            {sub && <p>{sub}</p>}
          </div>
          <div className="cm-head-acts">
            <button className="cm-x" onClick={onClose} aria-label="Close">
              <Fa icon={faXmark} size={22} />
            </button>
          </div>
        </header>
        <div className="cm-body">{children}</div>
        <footer className="cm-foot">{foot}</footer>
      </div>
    </div>
  );
}

export function Hint({ children }: { children: ReactNode }) {
  return <p className="cm-hint">{children}</p>;
}
