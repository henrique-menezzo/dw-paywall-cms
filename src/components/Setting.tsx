import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode, type SyntheticEvent } from 'react';
import { checkCode, discountFor, initiator, offerName, plan, RECURLY, type Badge, type BadgeStyle, type Discount, type Display, type Method, type PlanId, type Value } from '../data';
import { fmt, money, money2, price } from '../price';
import { get, overriddenIn, parentValue, show, source, testFor, useDraft, useStore } from '../store';
import { openField, seeChange, showField } from '../focus';

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

// false for people with view-only access: everything shows, nothing changes
export const useCanEdit = () => useStore((s) => s.canEdit);

// each field's label points at its control
const FieldId = createContext<string | undefined>(undefined);
export const useFieldId = () => useContext(FieldId);

// a real <dialog>: focus stays inside, the page behind can't be reached, Escape closes it
export function useModal(close: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    // focus the dialog itself, so it's announced by name and no button wears a ring
    d?.focus();
    return () => d?.close();
  }, []);
  return {
    ref,
    tabIndex: -1,
    onCancel: (e: SyntheticEvent) => {
      e.preventDefault();
      close();
    },
  };
}

// ---------- the state of one setting where you are ----------
export function useSetting(k: string) {
  const d = useDraft();
  const scope = useStore((s) => s.scope);
  const variant = useStore((s) => s.variant);
  const set = useStore((s) => s.set);
  const reset = useStore((s) => s.reset);
  const canEdit = useCanEdit();
  const t = scope !== 'default' && scope !== 'profile' ? testFor(d, scope) : undefined;
  const v = t && variant && variant !== 'a' ? variant : null;
  const src = source(d, scope, k, v);
  return {
    value: get(d, scope, k, v),
    parent: parentValue(d, scope, k, v),
    scope,
    variant: v,
    variantName: v ? t!.variants.find((x) => x.id === v)?.name : undefined,
    mine: scope !== 'default' && (v ? src === 'variant' : src === 'override'),
    // the versions share whoever sees the pop-up, so one of them can't change that number
    locked: !canEdit || (!!v && k.startsWith('rollout.')),
    set: (x: Value) => set(k, x),
    reset: () => reset(k),
    overrides: scope === 'default' ? overriddenIn(d, k) : [],
  };
}

function OverriddenOn({ ids, k }: { ids: string[]; k: string }) {
  const d = useDraft();
  const go = useStore((s) => s.go);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', off);
    return () => document.removeEventListener('mousedown', off);
  }, [open]);
  if (!ids.length) return null;
  return (
    <span className="f-on" ref={ref}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}>
        <i className="dot" />
        {ids.length} {ids.length === 1 ? 'override' : 'overrides'}
      </button>
      {open && (
        <span className="f-pop">
          {ids.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                go('editor', id as never);
                openField(k);
              }}
            >
              <b>{initiator(id)?.name}</b>
              <small>{show(get(d, id as never, k), k)}</small>
            </button>
          ))}
        </span>
      )}
    </span>
  );
}

// Right of the label: nothing when it follows Default. "Override" and Reset when it doesn't.
export function Mark({ k, label }: { k: string; label?: string }) {
  const s = useSetting(k);
  const canEdit = useCanEdit();
  const on = useStore((x) => x.pv.diff === k);
  if (s.scope === 'default') return <OverriddenOn ids={s.overrides} k={k} />;
  if (!s.mine) return null;
  return (
    <span className={cx('f-mark', s.variant && 'is-variant')}>
      <button type="button" className="f-see" aria-pressed={on} title={`See it next to ${s.variant ? 'the original' : 'Default'}`} onClick={() => seeChange(k)}>
        <i />
        {s.variant ? 'Changed' : 'Override'}
      </button>
      {canEdit && (
        <button type="button" onClick={s.reset} aria-label={`Reset ${label ?? ''}`.trim()}>
          Reset
        </button>
      )}
    </span>
  );
}

export function Field({ k, label, hint, children }: { k: string; label: string; hint?: ReactNode; children: (v: Value, set: (x: Value) => void) => ReactNode }) {
  const s = useSetting(k);
  const id = useId();
  return (
    <div className={cx('f', s.mine && 'is-changed', s.variant && 'in-variant')} data-key={k} data-help={k}>
      <div className="f-head">
        <label className="f-label" htmlFor={id}>
          {label}
        </label>
        <Mark k={k} label={label} />
      </div>
      <fieldset className="ctl" disabled={s.locked} onFocusCapture={() => showField(k)}>
        <FieldId.Provider value={id}>{children(s.value, s.set)}</FieldId.Provider>
      </fieldset>
      {hint && <p className="f-hint">{hint}</p>}
    </div>
  );
}

// one white card per kind of thing: settings, text, plans, layout
// help = its name for the guides, which can point at it
export function Card({ title, aside, children, className, help }: { title?: ReactNode; aside?: ReactNode; children: ReactNode; className?: string; help?: string }) {
  return (
    <section className={cx('card', className)} data-help={help}>
      {(title || aside) && (
        <header className="card-h">
          {title && <h3>{title}</h3>}
          {aside}
        </header>
      )}
      {children}
    </section>
  );
}

// a plain field that isn't inherited (offer cards, test settings)
export function Plain({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  const id = useId();
  const canEdit = useCanEdit();
  return (
    <div className="f">
      <div className="f-head">
        <label className="f-label" htmlFor={id}>
          {label}
        </label>
      </div>
      <fieldset className="ctl" disabled={!canEdit}>
        <FieldId.Provider value={id}>{children}</FieldId.Provider>
      </fieldset>
      {hint && <p className="f-hint">{hint}</p>}
    </div>
  );
}

// ---------- controls ----------
export function Text({ value, set, placeholder, area }: { value: Value; set: (x: Value) => void; placeholder?: string; area?: boolean }) {
  const id = useFieldId();
  if (area) return <textarea id={id} className="i is-area" rows={2} value={(value as string) ?? ''} placeholder={placeholder} onChange={(e) => set(e.target.value)} />;
  return <input id={id} className="i" value={(value as string) ?? ''} placeholder={placeholder} onChange={(e) => set(e.target.value)} />;
}

// free = it only changes the preview, so people who can't edit can use it too
export function Toggle({ on, set, label, name, free }: { on: boolean; set: (x: boolean) => void; label?: string; name?: string; free?: boolean }) {
  const canEdit = useCanEdit();
  return (
    <button type="button" role="switch" disabled={!canEdit && !free} aria-checked={on} aria-label={label ? undefined : name} className={cx('tg', on && 'is-on')} onClick={() => set(!on)}>
      <span className="tg-track">
        <span className="tg-knob" />
      </span>
      {label && <span className="tg-label">{label}</span>}
    </button>
  );
}

export function Seg<T extends string>({ value, set, options, className }: { value: T; set: (v: T) => void; options: { value: T; label: ReactNode; title?: string }[]; className?: string }) {
  return (
    <div className={cx('seg', className)} role="group">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} title={o.title} aria-label={o.title} className={cx(o.value === value && 'is-on')} onClick={() => set(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

const METHOD_NAMES: Record<Method, string> = { card: 'Card', apple: 'Apple Pay', google: 'Google Pay' };
export function Chips<T extends string>({ value, set, options }: { value: T[]; set: (x: T[]) => void; options: { value: T; label: ReactNode; off?: boolean }[] }) {
  const all = options.map((o) => o.value);
  return (
    <div className="chips">
      {options.map((o) => {
        const on = value.includes(o.value);
        return (
          <button key={o.value} type="button" aria-pressed={on} className={cx('chip', on && 'is-on', o.off && 'is-off')} onClick={() => set(on ? value.filter((x) => x !== o.value) : all.filter((x) => x === o.value || value.includes(x)))}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
export function Methods({ value, set }: { value: Method[]; set: (x: Method[]) => void }) {
  return <Chips value={value} set={set} options={(['card', 'apple', 'google'] as Method[]).map((m) => ({ value: m, label: METHOD_NAMES[m] }))} />;
}

// The colors look the way they do in the preview. The black badge is the one that turns white in dark mode.
export const useDark = () => useStore((s) => s.pv.theme === 'dark');
export function BadgeColors({ value, set }: { value: BadgeStyle; set: (x: BadgeStyle) => void }) {
  const dark = useDark();
  return (
    <>
      <Seg<BadgeStyle>
        className={cx('is-badges', dark && 'is-dark')}
        value={value}
        set={set}
        options={[
          { value: 'none', label: 'None' },
          { value: 'default', label: <em className="dw-badge is-default">Grey</em> },
          { value: 'red', label: <em className="dw-badge is-red">Red</em> },
          { value: 'inverse', label: <em className="dw-badge is-inverse">{dark ? 'White' : 'Black'}</em> },
        ]}
      />
      {value === 'inverse' && <p className="f-hint">{dark ? 'Black in light mode.' : 'White in dark mode.'}</p>}
    </>
  );
}

export function BadgeCtl({ value, set }: { value: Badge; set: (x: Badge) => void }) {
  const b = value ?? { style: 'none', text: '' };
  return (
    <div className="badge-ctl">
      <BadgeColors value={b.style} set={(style) => set({ style, text: style === 'none' ? '' : b.text || 'MOST POPULAR' })} />
      {b.style !== 'none' && <input className="i" value={b.text} placeholder="Badge text" onChange={(e) => set({ ...b, text: e.target.value.toUpperCase() })} />}
    </div>
  );
}

export function DisplayCtl({ value, set, id, actual }: { value: Display; set: (x: Display) => void; id: PlanId; actual: number | null }) {
  const p = plan(id);
  if (p.cadence === 'once') return <p className="f-hint">One-time price, shown as {money(actual ?? p.price)}.</p>;
  const m = (actual ?? p.price) / (p.cadence === 'year' ? 12 : 1);
  return (
    <Seg<Display>
      value={value}
      set={set}
      options={[
        { value: 'whole', label: fmt(m, 'whole') },
        { value: 'charm', label: fmt(m, 'charm') },
        { value: 'decimal', label: fmt(m, 'decimal') },
      ]}
    />
  );
}

export function ActualCtl({ value, set, id }: { value: number | null; set: (x: number | null) => void; id: PlanId }) {
  const p = plan(id);
  const per = p.cadence === 'year' ? 'a year' : p.cadence === 'month' ? 'a month' : 'one time';
  const [txt, setTxt] = useState(value == null ? '' : String(value));
  useEffect(() => setTxt(value == null ? '' : String(value)), [value]);
  return (
    <div className="money">
      <span>$</span>
      <input
        className="i"
        inputMode="decimal"
        value={txt}
        placeholder={p.price.toFixed(2)}
        onChange={(e) => {
          const t = e.target.value.replace(/[^\d.]/g, '');
          setTxt(t);
          set(t === '' ? null : Number(t));
        }}
      />
      <small>{per}</small>
    </div>
  );
}

// Only the code is typed. The % comes from Recurly
export function DiscountCtl({ value, set, id, actual = null, display = 'whole' }: { value: Discount; set: (x: Discount) => void; id: PlanId; actual?: number | null; display?: Display }) {
  const canEdit = useCanEdit();
  const [pending, setPending] = useState(false);
  const [typed, setTyped] = useState(false);
  const code = value?.code ?? '';
  useEffect(() => {
    if (!code || !typed) return;
    setPending(true);
    const t = setTimeout(() => setPending(false), 450);
    return () => clearTimeout(t);
  }, [code, typed]);
  if (!value)
    return (
      <div className="disc is-none">
        <span>Full price</span>
        {canEdit && (
          <button type="button" className="link" onClick={() => set({ code: '', pct: 0 })}>
            Add a discount
          </button>
        )}
      </div>
    );
  const c = checkCode(value, id);
  const r = RECURLY[value.code.trim()];
  const ok = c?.state === 'ok';
  const pr = price({ id, actual, display, discount: ok ? value : null });
  const list = `codes-${id}`;
  return (
    <div className="disc">
      <div className="disc-row">
        <input
          className="i is-code"
          value={value.code}
          list={list}
          spellCheck={false}
          autoComplete="off"
          placeholder="Offer code from Recurly"
          aria-label="Offer code from Recurly"
          onChange={(e) => {
            setTyped(true);
            set(discountFor(e.target.value.replace(/\s/g, '')));
          }}
        />
        <datalist id={list}>
          {Object.entries(RECURLY)
            .filter(([, x]) => x.plans.includes(id))
            .map(([k, x]) => (
              <option key={k} value={k}>
                {offerName(x)}
              </option>
            ))}
        </datalist>
        {canEdit && (
          <button type="button" className="link is-quiet" onClick={() => set(null)}>
            Remove
          </button>
        )}
      </div>
      {code &&
        (pending ? (
          <p className="check is-wait">Checking Recurly…</p>
        ) : ok ? (
          <p className="check is-ok">✓ {offerName(value)} in Recurly</p>
        ) : c?.state === 'plan' ? (
          <p className="check is-bad">
            This code doesn’t apply to {plan(id).name} in Recurly. It works on {r.plans.map((x) => plan(x).name).join(', ')}.
          </p>
        ) : (
          <p className="check is-bad">There’s no code called “{value.code}” in Recurly. Check the spelling or remove the discount.</p>
        ))}
      {ok && !pending && (
        <p className="f-hint">
          Shows {pr.was && <s>{pr.was}</s>} <b>{pr.big}{pr.per}</b>
          {value.intro && <>, then {money2(value.intro.then)} a year</>}
          {!value.intro && plan(id).cadence === 'year' && <>, {money(pr.first)} the first year</>}
          {plan(id).cadence === 'month' && <>, {money(pr.first)} the first month</>}
        </p>
      )}
    </div>
  );
}
