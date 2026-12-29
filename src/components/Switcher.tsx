import { AB, EDITION, EDITIONS, scopeName } from '../data';
import { openEdition, useStore } from '../store';

// Not part of the CMS: lets whoever reviews the prototype go from one phase to another without losing their place.
// It sits on the empty side of the top bar, so it never covers the menu or a setting.
export function Switcher() {
  const test = useStore((s) => s.tests[0]);
  const here = useStore((s) => s.route === 'editor' && s.scope === s.tests[0]?.scope);
  const go = useStore((s) => s.go);
  const setVariant = useStore((s) => s.setVariant);
  const see = () => {
    go('editor', test.scope);
    setVariant(test.variants[1]?.id ?? null);
    window.scrollTo(0, 0);
  };
  return (
    <section className="proto" aria-label="Prototype version">
      <div className="proto-seg">
        {EDITIONS.map(({ n, what }) => (
          <button key={n} type="button" aria-pressed={n === EDITION} title={what} onClick={() => n !== EDITION && openEdition(n)}>
            V{n}
          </button>
        ))}
      </div>
      <span className="proto-what">{EDITIONS[EDITION - 1].what}</span>
      {AB && test && !here && (
        <button type="button" className="proto-go" onClick={see}>
          See the test on {scopeName(test.scope)}
        </button>
      )}
    </section>
  );
}
