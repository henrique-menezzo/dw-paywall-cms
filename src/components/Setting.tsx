import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode, type SyntheticEvent } from 'react';
import { checkCode, initiator, plan, RECURLY, type Badge, type BadgeStyle, type Discount, type Display, type Method, type PlanId, type Value } from '../data';
import { fmt, money, price } from '../price';
import { get, overriddenIn, panelOf, parentValue, source, testFor, useDraft, useStore } from '../store';

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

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
    // a version can't change who gets the test, or any part the test doesn't change
    locked: !!v && (k.startsWith('rollout.') || panelOf(k) !== t!.part),
    lockedByPart: !!v && !k.startsWith('rollout.') && panelOf(k) !== t!.part,
    set: (x: Value) => set(k, x),
    reset: () => reset(k),
    overrides: scope === 'default' ? overriddenIn(d, k) : [],
  };
}

function ChangedOn({ ids }: { ids: string[] }) {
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
        Different on {ids.length}
      </button>
      {open && (
        <span className="f-pop">
          {ids.map((id) => (
            <button key={id} type="button" onClick={() => go('editor', id as never)}>
              {initiator(id)?.name}
            </button>
          ))}
        </span>
      )}
    </span>
  );
}

// Right of the label: nothing when it follows Default. A dot, "Changed" and Reset when it doesn't.
export function Mark({ k, label }: { k: string; label?: string }) {
  const s = useSetting(k);
  if (s.scope === 'default') return <ChangedOn ids={s.overrides} />;
  if (s.lockedByPart) return null;
  if (s.locked) return <span className="f-note">Same for every version</span>;
  if (!s.mine) return null;
  return (
    <span className={cx('f-mark', s.variant && 'is-variant')}>
      <i />
      {s.variant ? s.variantName : 'Changed'}
      <button type="button" onClick={s.reset} aria-label={`Reset ${label ?? ''}`.trim()}>
        Reset
      </button>
    </span>
  );
}

export function Field({ k, label, hint, children }: { k: string; label: string; hint?: ReactNode; children: (v: Value, set: (x: Value) => void) => ReactNode }) {
  const s = useSetting(k);
  const id = useId();
  return (
    <div className={cx('f', s.mine && 'is-changed', s.variant && 'in-variant', s.locked && 'is-locked')} data-key={k}>
      <div className="f-head">
        <label className="f-label" htmlFor={id}>
          {label}
        </label>
        <Mark k={k} label={label} />
      </div>
      <FieldId.Provider value={id}>{children(s.value, s.locked ? () => {} : s.set)}</FieldId.Provider>
      {hint && <p className="f-hint">{hint}</p>}
    </div>
  );
}

// one white card per kind of thing: settings, text, plans, layout
export function Card({ title, aside, children, className }: { title?: ReactNode; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('card', className)}>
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
  return (
    <div className="f">
      <div className="f-head">
        <label className="f-label" htmlFor={id}>
          {label}
        </label>
      </div>
      <FieldId.Provider value={id}>{children}</FieldId.Provider>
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

export function Toggle({ on, set, label, name }: { on: boolean; set: (x: boolean) => void; label?: string; name?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label ? undefined : name} className={cx('tg', on && 'is-on')} onClick={() => set(!on)}>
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

export function BadgeCtl({ value, set }: { value: Badge; set: (x: Badge) => void }) {
  const b = value ?? { style: 'none', text: '' };
  return (
    <div className="badge-ctl">
      <Seg<BadgeStyle>
        value={b.style}
        set={(style) => set({ style, text: style === 'none' ? '' : b.text || 'MOST POPULAR' })}
        options={[
          { value: 'none', label: 'None' },
          { value: 'default', label: <em className="dw-badge is-default">Grey</em> },
          { value: 'red', label: <em className="dw-badge is-red">Red</em> },
          { value: 'inverse', label: <em className="dw-badge is-inverse">Black</em> },
        ]}
      />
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

// Offer code + % off, checked against Recurly as you type
export function DiscountCtl({ value, set, id, actual = null, display = 'whole' }: { value: Discount; set: (x: Discount) => void; id: PlanId; actual?: number | null; display?: Display }) {
  const [pending, setPending] = useState(false);
  const code = value?.code ?? '';
  useEffect(() => {
    if (!code) return;
    setPending(true);
    const t = setTimeout(() => setPending(false), 450);
    return () => clearTimeout(t);
  }, [code]);
  if (!value)
    return (
      <div className="disc is-none">
        <span>Full price</span>
        <button type="button" className="link" onClick={() => set({ code: '', pct: 0 })}>
          Add a discount
        </button>
      </div>
    );
  const c = checkCode(value, id);
  const r = RECURLY[value.code.trim()];
  const pr = price({ id, actual, display, discount: value.pct > 0 ? value : null });
  return (
    <div className="disc">
      <div className="disc-row">
        <input className="i is-code" value={value.code} spellCheck={false} placeholder="Offer code" aria-label="Offer code" onChange={(e) => set({ ...value, code: e.target.value.replace(/\s/g, '') })} />
        <span className="pct">
          <input className="i" inputMode="numeric" value={value.pct || ''} placeholder="0" aria-label="Percent off" onChange={(e) => set({ ...value, pct: Math.max(0, Math.min(100, Number(e.target.value.replace(/\D/g, '')) || 0)) })} />
          <i>% off</i>
        </span>
        <button type="button" className="link is-quiet" onClick={() => set(null)}>
          Remove
        </button>
      </div>
      {code &&
        (pending ? (
          <p className="check is-wait">Checking Recurly…</p>
        ) : c?.state === 'ok' ? (
          <p className="check is-ok">✓ Matches Recurly</p>
        ) : c?.state === 'pct' ? (
          <p className="check is-bad">
            Recurly takes {c.pct}% off with this code.
            <button type="button" onClick={() => set({ ...value, pct: c.pct! })}>
              Use {c.pct}%
            </button>
          </p>
        ) : c?.state === 'plan' ? (
          <p className="check is-bad">This code doesn’t apply to {plan(id).name} in Recurly. It works on {r.plans.map((x) => plan(x).name).join(', ')}. Pick one of those plans or use another code.</p>
        ) : (
          <p className="check is-bad">There’s no code called “{value.code}” in Recurly. Check the spelling or remove the discount.</p>
        ))}
      {value.pct > 0 && (
        <p className="f-hint">
          Shows <s>{pr.was}</s> <b>{pr.big}{pr.per}</b>
          {plan(id).cadence === 'year' && <>, {money(pr.first)} the first year</>}
          {plan(id).cadence === 'month' && <>, {money(pr.first)} the first month</>}
        </p>
      )}
    </div>
  );
}
