import { useEffect, useRef, useState, type ReactNode } from 'react';
import { faChevronDown, faChevronLeft, faChevronRight, faHouse } from '@fortawesome/free-solid-svg-icons';
import { Fa, Logo, faRotateLight, faStarLight, faToolsLight, faVideoLight } from './Icon';
import { cx } from './Setting';
import { LIFECYCLE } from '../data';
import { useStore } from '../store';

// the name in the top bar opens a small menu, so the prototype can be seen with each kind of access
function UserMenu() {
  const canEdit = useStore((s) => s.canEdit);
  const setCanEdit = useStore((s) => s.setCanEdit);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', off);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', off);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  const pick = (on: boolean) => {
    setCanEdit(on);
    setOpen(false);
  };
  return (
    <div className="c-user" ref={ref}>
      <button type="button" className="c-user-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="c-avatar">H</span>
        <span>Henrique Menezzo</span>
        <Fa icon={faChevronDown} size={20} className="c-user-chev" />
      </button>
      {open && (
        <div className="c-user-menu">
          <p>Prototype: see it as someone who</p>
          <button type="button" aria-pressed={canEdit} onClick={() => pick(true)}>
            Can edit and publish
          </button>
          <button type="button" aria-pressed={!canEdit} onClick={() => pick(false)}>
            Can only view
          </button>
        </div>
      )}
    </div>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const go = useStore((s) => s.go);
  // the Lifecycle page is one of the tabs of Home, so both are marked there. Inside a section, its pages are listed
  const hub = useStore((s) => s.route === 'hub');
  const more = !hub && <Fa icon={faChevronRight} size={12} className="c-side-chev" />;
  return (
    <div className="c-app">
      <nav className="c-top">
        <a className="c-top-logo" href="#/lifecycle" onClick={() => go('hub')} aria-label="DailyWire CMS">
          <Logo />
        </a>
        <UserMenu />
      </nav>
      <aside className="c-side">
        <div className="c-side-list">
          <a className={cx('c-side-row', hub && 'is-open')}>
            <Fa icon={faHouse} size={16} className="c-side-ico" />
            <span>Home</span>
          </a>
          <hr />
          <a className="c-side-row">
            <Fa icon={faStarLight} size={16} className="c-side-ico is-star" />
            <span>Favorites</span>
            {more}
          </a>
          <hr />
          <a className="c-side-row">
            <Fa icon={faVideoLight} size={16} className="c-side-ico" />
            <span>Content</span>
            {more}
          </a>
          <button type="button" className="c-side-row is-open" onClick={() => go('hub')}>
            <Fa icon={faRotateLight} size={16} className="c-side-ico" />
            <span>Lifecycle</span>
            {!hub && <Fa icon={faChevronDown} size={12} className="c-side-chev" />}
          </button>
          {!hub && (
            <div className="c-side-subs">
              {LIFECYCLE.map((t) =>
                t.live ? (
                  <a key={t.title} className="c-side-sub is-on" href="#/lifecycle/paywalls" onClick={() => go('overview')}>
                    {t.title}
                  </a>
                ) : (
                  <a key={t.title} className="c-side-sub">
                    {t.title}
                  </a>
                ),
              )}
            </div>
          )}
          <a className="c-side-row">
            <Fa icon={faToolsLight} size={16} className="c-side-ico" />
            <span>CMS Config</span>
            {more}
          </a>
        </div>
        <button className="c-side-collapse">
          <Fa icon={faChevronLeft} size={14} />
          <span>Collapse</span>
        </button>
      </aside>
      <main className="c-main">{children}</main>
    </div>
  );
}
