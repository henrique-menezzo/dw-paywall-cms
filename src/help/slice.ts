import type { State } from '../store';
import type { Shot, Where } from './guides';
import { needsCard, showField, tabNow } from '../focus';
import { insteadOf, openPlace, whereNow } from './place';

// ---------- the help: what the panel shows, and where on the screen it points ----------
export type HelpCtx = { guide: string; section: string | null } | null;
/** What the panel shows: its home, one topic, or one guide open on a step. */
export type HelpView = { open: boolean; guide: string | null; section: string | null; topic: string | null };

export type HelpSlice = {
  ctx: HelpCtx;
  help: HelpView;
  palette: boolean;
  spot: { target: string; or?: string; n: number } | null;
  pinned: number;
  lightbox: { shots: Shot[]; i: number } | null;
  setPalette: (open: boolean) => void;
  setCtx: (ctx: HelpCtx) => void;
  openHelp: (guide?: string | null, section?: string | null) => void;
  helpHome: () => void;
  openTopic: (topic: string) => void;
  toggleHelp: () => void;
  closeHelp: () => void;
  setSection: (id: string | null) => void;
  goThere: (w: Where, guide: string, section: string) => void;
  clearSpot: () => void;
  openLightbox: (shots: Shot[], i: number) => void;
  closeLightbox: () => void;
};

// the guide and the step for the screen someone is on
export function ctxOf(s: Pick<State, 'route' | 'scope' | 'panel' | 'openPlan' | 'variant'>): HelpCtx {
  if (s.route === 'help') return null;
  if (s.route === 'overview') return { guide: 'change-a-paywall', section: 'pick' };
  if (s.variant) return { guide: 'ab-tests', section: 'edit' };
  if (s.scope === 'profile') return { guide: 'discounts', section: 'profile' };
  if (s.panel === 'offer') return { guide: 'offer-cards', section: 'who' };
  if (s.openPlan) return { guide: 'change-a-paywall', section: 'plan' };
  return { guide: 'change-a-paywall', section: tabNow() };
}

// ?how=home, ?how=discounts or ?how=discounts.code opens the panel right there
export const howParam = (h: HelpView) => (!h.open ? null : h.guide ? h.guide + (h.section ? '.' + h.section : '') : (h.topic ?? 'home'));
export function fromHow(how: string | null, isTopic: (id: string) => boolean): HelpView {
  if (!how) return { open: false, guide: null, section: null, topic: null };
  if (how === 'home') return { open: true, guide: null, section: null, topic: null };
  if (isTopic(how)) return { open: true, guide: null, section: null, topic: how };
  const [guide, section = null] = how.split('.');
  return { open: true, guide, section, topic: null };
}

export const helpSlice = (set: (p: Partial<State>) => void, get: () => State): Omit<HelpSlice, 'ctx' | 'help'> => ({
  palette: false,
  spot: null,
  pinned: 0,
  lightbox: null,
  setPalette: (palette) => set({ palette }),

  // The page tells the help where the person is. If the panel is showing this page's guide, it follows along
  setCtx: (ctx) => {
    const { help, ctx: prev, pinned } = get();
    if (prev?.guide === ctx?.guide && prev?.section === ctx?.section) return;
    // a step picked on purpose ("Take me there") wins over the screen it lands on
    const follow = ctx && prev && help.open && help.guide === prev.guide && Date.now() - pinned > 1200;
    set({ ctx, ...(follow && { help: { ...help, ...ctx, topic: null } }) });
  },

  openHelp: (guide, section) => {
    const ctx = get().ctx;
    const g = guide !== undefined ? guide : (ctx?.guide ?? null);
    const sec = section !== undefined ? section : g && g === ctx?.guide ? ctx.section : null;
    set({ help: { open: true, guide: g, section: sec, topic: null } });
  },
  helpHome: () => set({ help: { ...get().help, guide: null, section: null, topic: null } }),
  openTopic: (topic) => set({ help: { ...get().help, guide: null, section: null, topic } }),
  toggleHelp: () => (get().help.open ? get().closeHelp() : get().openHelp()),
  closeHelp: () => {
    if (get().help.open) set({ help: { ...get().help, open: false } });
  },
  setSection: (section) => set({ help: { ...get().help, section } }),

  goThere: (w, guide, section) => {
    set({ pinned: Date.now() });
    const { to, target } = whereNow(w);
    openPlace(to);
    // the field may need another person in the preview, or it isn't on the page
    if (needsCard(target)) get().setPanel('checkout');
    showField(target);
    set({ help: { open: true, guide, section, topic: null }, spot: { target, or: insteadOf(target), n: Date.now() } });
  },
  clearSpot: () => set({ spot: null }),

  openLightbox: (shots, i) => set({ lightbox: { shots, i } }),
  closeLightbox: () => set({ lightbox: null }),
});
