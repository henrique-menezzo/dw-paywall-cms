import { useEffect, useRef, useState, type ReactNode } from 'react';
import { faBookOpen, faChevronDown, faChevronLeft, faChevronRight, faHouse } from '@fortawesome/free-solid-svg-icons';
import { faStar } from '@fortawesome/free-regular-svg-icons';
import { Fa, Logo } from './Icon';
import { cx } from './Setting';
import { Switcher } from './Switcher';
import { HowTo } from '../help/Overlays';
import { HOME } from '../data';
import { GROUP, MENU } from '../menu';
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

export function Shell({ children, panel }: { children: ReactNode; panel?: ReactNode }) {
  const go = useStore((s) => s.go);
  const inHelp = useStore((s) => s.route === 'help');
  // the group you're in starts open, and opens again when you come back from the Help Library
  const [open, setOpen] = useState<Record<string, boolean>>({ [GROUP]: !inHelp });
  useEffect(() => {
    if (!inHelp) setOpen((o) => ({ ...o, [GROUP]: true }));
  }, [inHelp]);
  return (
    <div className={cx('c-app', !!panel && 'has-panel', inHelp && 'is-docs')}>
      <nav className="c-top">
        <Switcher />
        <a className="c-top-logo" href="#/lifecycle/paywalls" onClick={() => go('overview')} aria-label="DailyWire CMS">
          <Logo />
        </a>
        <UserMenu />
      </nav>
      <aside className="c-side">
        <div className="c-side-list">
          <a className="c-side-row">
            <Fa icon={faHouse} size={20} className="c-side-ico" />
            <span>Home</span>
          </a>
          <hr />
          <a className="c-side-row">
            <Fa icon={faStar} size={20} className="c-side-ico is-star" />
            <span>Favorites</span>
            <Fa icon={faChevronRight} size={12} className="c-side-chev" />
          </a>
          <hr />
          {MENU.map((g) => (
            <div key={g.name}>
              <button type="button" className={cx('c-side-row', open[g.name] && 'is-open')} onClick={() => setOpen((o) => ({ ...o, [g.name]: !o[g.name] }))} aria-expanded={!!open[g.name]}>
                <Fa icon={g.icon} size={20} className="c-side-ico" />
                <span>{g.name}</span>
                <Fa icon={open[g.name] ? faChevronDown : faChevronRight} size={12} className="c-side-chev" />
              </button>
              {open[g.name] &&
                g.items.map((name) =>
                  name === HOME ? (
                    <a key={name} className={cx('c-side-sub', !inHelp && 'is-on')} href="#/lifecycle/paywalls" onClick={() => go('overview')}>
                      {name}
                    </a>
                  ) : (
                    <a key={name} className="c-side-sub">
                      {name}
                    </a>
                  ),
                )}
            </div>
          ))}
        </div>
        <div className="c-side-foot">
          <a className={cx('c-side-row c-side-help', inHelp && 'is-here')} href="#/help">
            <Fa icon={faBookOpen} size={18} className="c-side-ico" />
            <span>Help Library</span>
          </a>
          <button type="button" className="c-side-collapse">
            <Fa icon={faChevronLeft} size={16} />
            <span>Collapse</span>
          </button>
        </div>
      </aside>
      <main className="c-main">{children}</main>
      {panel}
    </div>
  );
}

// where you are on the left, help on the right: the same bar on every page, as in the Help Library
export type Crumb = { label: string; to?: string; go?: () => void };
export function PageBar({ crumbs, howto = true, children }: { crumbs: Crumb[]; howto?: boolean; children?: ReactNode }) {
  return (
    <div className="h-pagebar">
      <nav className="h-crumbs" aria-label="Breadcrumb">
        {crumbs.map((c, i) => (
          <span key={i} className="h-crumb">
            {i > 0 && <Fa icon={faChevronRight} size={10} className="h-crumb-sep" />}
            {c.to ? (
              <a href={'#' + c.to} onClick={c.go}>
                {c.label}
              </a>
            ) : (
              <b>{c.label}</b>
            )}
          </span>
        ))}
      </nav>
      <div className="h-pagebar-end">
        {children}
        {howto && <HowTo />}
      </div>
    </div>
  );
}
