import { faAngleRight } from '@fortawesome/free-solid-svg-icons';
import { faStar } from '@fortawesome/free-regular-svg-icons';
import { Fa } from '../components/Icon';
import { LIFECYCLE } from '../data';
import { useStore } from '../store';

// The real Lifecycle page of the CMS (Home, ?page=lifecycle), with one new card at the end
export function Hub() {
  const go = useStore((s) => s.go);
  return (
    <div className="c-hub">
      <header>
        <h1>Lifecycle</h1>
        <p>Dynamic benefits, lifecycle offers, promo items, newsletters, membership CTAs, and notification preferences.</p>
      </header>
      <div className="c-cards">
        {LIFECYCLE.map((t) => (
          <div key={t.title} className="c-hcard">
            <a
              href={t.live ? '#/lifecycle/paywalls' : undefined}
              className={t.live ? 'is-live' : undefined}
              onClick={(e) => {
                if (!t.live) return;
                e.preventDefault();
                go('overview');
              }}
            >
              <h2>{t.title}</h2>
              <p>{t.desc}</p>
              <span>
                Open <Fa icon={faAngleRight} size={14} />
              </span>
            </a>
            <Fa icon={faStar} size={18} className="c-hcard-star" />
          </div>
        ))}
      </div>
    </div>
  );
}
