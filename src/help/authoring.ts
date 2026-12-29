import { fieldLabel } from '../data';
import type { Block, Guide, Section, Shot } from './guides';
import { GUIDES } from './guides';
import { useAuthored } from './authored';
import { slugify } from './topics';

export const uid = () => 'step-' + Math.random().toString(36).slice(2, 7);

/** A guide's address comes from its title, with a number when that one is taken. */
function newId(title: string): string {
  const { drafts, published } = useAuthored.getState();
  const base = slugify(title) || 'guide';
  const taken = (id: string) => id === 'write' || id in drafts || id in published || GUIDES.some((g) => g.id === id);
  let id = base;
  for (let n = 2; taken(id); n++) id = `${base}-${n}`;
  return id;
}

/** A new guide. The outline gives a non-writer the usual shape of a task to fill in. */
export type Start = 'outline' | 'blank' | 'paste';
export function starterGuide(topic: string, title: string, start: Start): Guide {
  const step = (t: string, hint: string): Section => ({ id: uid(), title: t, blocks: [{ t: 'p', text: '' }], hint });
  return {
    id: newId(title),
    topic,
    title,
    intro: '',
    updated: new Date().toISOString().slice(0, 10),
    body: start === 'paste' ? [] : undefined,
    sections:
      start === 'paste'
        ? []
        : start === 'outline'
          ? [
              step('Open the initiator', 'Where to find it. For example: in the list, click Movie.'),
              step('Make the change', 'Which tab it’s on and what goes in each field.'),
              step('Check the preview', 'Who to look at it as, and what it should look like.'),
              step('Publish', 'How to make it live, and how to check it worked.'),
            ]
          : [step('', 'What to do in this step.')],
  };
}

/** Plain names for the spots a step can point at (the `data-help` marks). A setting goes by its own name. */
const SPOTS: Record<string, string> = {
  initiators: 'List of initiators',
  'default-settings': 'Default settings',
  'publish-bar': 'Publish and History',
  history: 'History button',
  'preview-who': 'Who you’re looking at',
  'preview-tools': 'Light, dark, phone and desktop',
  'preview-steps': 'Screens of the flow',
  overrides: 'List of overrides',
  apply: 'Apply to other initiators',
  tabs: 'Paywall, Checkout and Success',
  'add-plan': 'Add a plan',
  'save-plan': 'Save plan',
  'offer-card': 'Who sees the offer card',
  'offer-image': 'Image of the offer card',
  'offer-text': 'Text of the offer card',
  test: 'A/B test',
  compare: 'Compare side by side',
  howto: 'Help button',
};
export const spotLabel = (target: string) => SPOTS[target] ?? fieldLabel(target);

const filled = (b: Block): boolean => {
  switch (b.t) {
    case 'p':
    case 'h':
    case 'callout':
      return !!b.text.trim();
    case 'steps':
    case 'list':
      return b.items.some((x) => x.trim());
    case 'defs':
      return b.items.some(([k, v]) => k.trim() && v.trim());
    case 'shots':
      return b.shots.length > 0;
    case 'video':
      return !!b.src;
    case 'more':
      return b.blocks.some(filled);
  }
};
export const stepHasContent = (s: Section) => s.blocks.some(filled);

/** What has to be true before a guide can go live. */
export function readiness(g: Guide) {
  // a pasted doc can go live as it is: a title and some text
  if (!g.sections.length)
    return [
      { label: 'A title', ok: !!g.title.trim() },
      { label: 'Some text', ok: (g.body ?? []).some(filled) },
    ];
  return [
    { label: 'A title', ok: !!g.title.trim() },
    { label: 'A one-line description', ok: !!g.intro.trim() },
    { label: 'At least one step', ok: g.sections.length > 0 },
    { label: 'Every step has a title', ok: g.sections.length > 0 && g.sections.every((s) => s.title.trim()) },
    { label: 'Every step says what to do', ok: g.sections.length > 0 && g.sections.every(stepHasContent) },
  ];
}

/** Screenshots are kept as data URLs so a draft survives a reload. Capped at 2400px wide (a 2x screen at 1200). */
export function readImage(file: File | Blob, alt = ''): Promise<Shot> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 2400 / img.naturalWidth);
      const w = Math.round(img.naturalWidth * scale);
      const h = Math.round(img.naturalHeight * scale);
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      c.getContext('2d')!.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      // 1x screenshots would show at half size (the guide assumes 2x captures), so count them double
      const retina = img.naturalWidth >= 1600;
      resolve({ src: c.toDataURL('image/webp', 0.85), alt, w: retina ? w : w * 2, h: retina ? h : h * 2 });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('not an image'));
    };
    img.src = url;
  });
}
