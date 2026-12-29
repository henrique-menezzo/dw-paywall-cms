import { useEffect, useRef, type MouseEvent } from 'react';
import type { PlanId, Scope } from '../data';
import { useStore, type Draft, type Viewer } from '../store';
import { Flow, Stage } from '../preview/Flow';
import type { Cfg } from '../preview/resolve';
import { editKey, editableText, spotsFor, tintChanges, useRetag } from '../preview/spots';
import { cx } from './Setting';

export type Side = { name: string; d: Draft; v: string | null };
type PaneProps = {
  side: Side & { cfg: Cfg };
  // what the picked setting says on this side
  value?: string;
  scope: Scope;
  viewer: Viewer;
  cur: PlanId;
  step: number;
  onStep: (n: number) => void;
  keys: Set<string>;
  plans: PlanId[];
  offers: string[];
  focus?: string;
  at: string;
  // clicking a text opens its field
  onEdit?: (k: string) => void;
};
// one side of a before and after: its name, the value, and the page with what's different tinted
export function Pane({ side, value, scope, viewer, cur, step, onStep, keys, plans, offers, focus, at, onEdit }: PaneProps) {
  const pv = useStore((s) => s.pv);
  const area = useRef<HTMLDivElement>(null);
  const spots = spotsFor(side.d, scope, side.v, viewer);
  useRetag(area, (el) => {
    tintChanges(el, spots, keys, plans, offers);
    if (onEdit) editableText(el, spots);
  });
  const onClick = (e: MouseEvent) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-edit]');
    if (!el || !onEdit) return;
    e.preventDefault();
    e.stopPropagation();
    onEdit(editKey(el, area.current, spots));
  };
  // bring the picked change into view when it's further down the pop-up
  useEffect(() => {
    const t = setTimeout(() => {
      const el = area.current;
      const m = focus?.match(/^plan\.\w+/);
      const hit = el?.querySelector<HTMLElement>(`[data-changed="${focus}"]`) ?? (m ? el?.querySelector<HTMLElement>(`[data-changed="${m[0]}"]`) : null);
      let box = hit?.parentElement;
      while (box && box !== el && !(box.scrollHeight > box.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
      if (!hit || !box || box === el) return;
      const r = box.getBoundingClientRect();
      const h = hit.getBoundingClientRect();
      const zoom = r.height / box.offsetHeight || 1;
      if (h.top < r.top || h.bottom > r.bottom) box.scrollTop += (h.top + h.height / 2 - r.top - r.height / 2) / zoom;
    }, 60);
    return () => clearTimeout(t);
  }, [focus, at, step, viewer, pv.device]);
  return (
    <section className="hs-col">
      <header>
        <b>{side.name}</b>
        {value && <span title={value}>{value}</span>}
      </header>
      <div className={cx('fs-col-stage', onEdit && 'can-edit')} ref={area} onClickCapture={onClick}>
        <Stage device={pv.device} theme={pv.theme} fit="contain" max={1}>
          <Flow cfg={side.cfg} scope={scope} viewer={viewer} cur={cur} device={pv.device} step={step} onStep={onStep} offers={side.d.offers} offerText={!!focus && /^(checkout\.dismiss|upgrade\.offer)/.test(focus)} />
        </Stage>
      </div>
    </section>
  );
}
