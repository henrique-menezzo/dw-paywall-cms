import { useEffect, type RefObject } from 'react';
import { CHECKOUT, PLANS, canChange, profileAllows, type PlanId, type Scope } from '../data';
import { get, isMember, same, type Draft, type Viewer } from '../store';
import { opensOn, planView, visiblePlans, type Cfg } from './resolve';

// Which setting each line of text in the preview comes from. The editor uses it to open a field on click,
// and the history uses it to tint what changed.
const norm = (t: string) => t.replace(/\s+/g, ' ').trim();
const esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export type Spot = { key: string; re: RegExp; plan?: PlanId };

// every piece of copy that can show in the preview, as a pattern ({discount} and friends match any short text, never the whole box around it)
export function spotsFor(d: Draft, scope: Scope, v: string | null, viewer: Viewer): Spot[] {
  const out: Spot[] = [];
  const add = (key: string, text: string, planId?: PlanId) => {
    const t = norm(text);
    if (t.length < 2) return;
    const body = t
      .split(/\{\w+\}/)
      .map(esc)
      .join('.{1,40}?');
    out.push({ key, re: new RegExp(`^${body}$`, 'i'), plan: planId });
  };
  const keys = new Set([...Object.keys(d.defaults), ...Object.keys(d.overrides[scope] ?? {})]);
  for (const k of keys) {
    if (k.startsWith('plan.') || k.startsWith('rollout.') || k === 'paywall.layout' || !canChange(k, !!v)) continue;
    const val = get(d, scope, k, v);
    if (typeof val === 'string') add(k, val);
  }
  for (const { id } of PLANS) {
    const p = planView(d, scope, id, v);
    add(`plan.${id}.title`, p.title, id);
    if (p.desc) add(`plan.${id}.desc`, p.desc, id);
    if (p.cta) add(`plan.${id}.cta`, p.cta, id);
  }
  // Profile only has the list of plans, and none of their text
  if (scope === 'profile') return out.filter((s) => profileAllows(s.key));
  // members see the upgrade title when there is one
  if (isMember(viewer)) out.sort((a, b) => Number(b.key === 'paywall.upgradeTitle') - Number(a.key === 'paywall.upgradeTitle'));
  return out;
}

const TEXT = 'h1, h2, h3, h4, p, span, strong, b, em, small, li, div, label';
// the innermost element that holds a text
function lines(stage: HTMLElement, sel: string, each: (el: HTMLElement, text: string) => void) {
  stage.querySelectorAll<HTMLElement>(sel).forEach((el) => {
    const t = norm(el.textContent ?? '');
    if (!t || t.length > 300) return;
    if ([...el.children].some((c) => norm(c.textContent ?? '') === t)) return;
    each(el, t);
  });
}

// the paywall's button, in the drawers and in the pop-up
const BUTTON = '.dw-cta, .dw-cm-cta';
// text inside a button or link stays a button: clicking it moves through the flow
export function editableText(stage: HTMLElement, spots: Spot[]) {
  stage.querySelectorAll('[data-edit]').forEach((el) => el.removeAttribute('data-edit'));
  lines(stage, TEXT, (el, t) => {
    if (el.closest('button, a, input, select, textarea')) return;
    const hit = spots.find((s) => s.re.test(t));
    if (hit) el.setAttribute('data-edit', hit.key);
  });
  // with no checkout to go to yet, the paywall's button opens its own text
  if (!CHECKOUT)
    stage.querySelectorAll(BUTTON).forEach((el) => {
      const t = norm(el.textContent ?? '');
      if (spots.some((s) => /^(paywall|plan\.\w+)\.cta$/.test(s.key) && s.re.test(t))) el.setAttribute('data-edit', 'paywall.cta');
    });
}
// the setting behind what was clicked. A plan with its own button label has that one on the button while it's picked
export function editKey(el: HTMLElement, stage: HTMLElement | null, spots: Spot[]): string {
  const own = el.matches(BUTTON) && `plan.${stage?.querySelector<HTMLElement>('[data-plan][aria-checked="true"]')?.dataset.plan}.cta`;
  return own && spots.some((s) => s.key === own) ? own : el.dataset.edit!;
}

// what's different on a place between two versions, counting what it gets from Default
export function diffKeys(a: Draft, b: Draft, scope: Scope, va: string | null, vb: string | null): Set<string> {
  const keys = new Set([...Object.keys(a.defaults), ...Object.keys(b.defaults), ...Object.keys(a.overrides[scope] ?? {}), ...Object.keys(b.overrides[scope] ?? {})]);
  return new Set([...keys].filter((k) => !same(get(a, scope, k, va), get(b, scope, k, vb))));
}

// when what changed is the plan that's picked first, that plan is what to look at
export function pickedFirst(keys: Set<string>, cfg: Cfg, viewer: Viewer, cur: PlanId): PlanId[] {
  const id = keys.has('plans.preselect') && opensOn(cfg, visiblePlans(cfg, viewer, cur));
  return id ? [id] : [];
}

// a soft tint behind what changed: the text itself, or the whole plan when it's the price, a badge or the discount
export function tintChanges(stage: HTMLElement, spots: Spot[], keys: Set<string>, plans: PlanId[], offers: string[]) {
  stage.querySelectorAll('[data-changed]').forEach((el) => el.removeAttribute('data-changed'));
  const mark = (sel: string, key: string) => stage.querySelectorAll(sel).forEach((el) => el.setAttribute('data-changed', key));
  for (const k of keys) {
    const m = k.match(/^plan\.(\w+)\.(badge|discount|discountBadge|display)$/);
    if (m) mark(`[data-plan="${m[1]}"]`, `plan.${m[1]}`);
  }
  plans.forEach((id) => mark(`[data-plan="${id}"]`, `plan.${id}`));
  offers.forEach((id) => mark(`[data-offer="${id}"]`, `offer.${id}`));
  for (const k of ['checkout.methods', 'upgrade.offer']) if (keys.has(k)) mark(`[data-hl="${k}"]`, k);
  const mine = spots.filter((s) => keys.has(s.key));
  lines(stage, `${TEXT}, button`, (el, t) => {
    const hit = mine.find((s) => s.re.test(t));
    if (hit && !el.closest('[data-changed]')) el.setAttribute('data-changed', hit.key);
  });
}

// run again every time the preview redraws, including its own clicks
export function useRetag(area: RefObject<HTMLElement | null>, tag: (el: HTMLElement) => void) {
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    let raf = 0;
    tag(el);
    const mo = new MutationObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => tag(el));
    });
    mo.observe(el, { childList: true, subtree: true, characterData: true });
    return () => {
      mo.disconnect();
      cancelAnimationFrame(raf);
    };
  });
}
