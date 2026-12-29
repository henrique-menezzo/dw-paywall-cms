import { AB, scopeName } from '../data';
import { openEdition, useStore } from '../store';

// Not part of the CMS: lets whoever reviews the prototype flip between V1 and V2 without losing their place.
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
        {([1, 2] as const).map((n) => {
          const on = AB === (n === 2);
          return (
            <button key={n} type="button" aria-pressed={on} title={n === 2 ? 'Everything in V1, plus A/B tests' : 'Edit and publish, no A/B tests'} onClick={() => !on && openEdition(n)}>
              V{n}
            </button>
          );
        })}
      </div>
      {AB && test && !here && (
        <button type="button" className="proto-go" onClick={see}>
          See the test on {scopeName(test.scope)}
        </button>
      )}
    </section>
  );
}
