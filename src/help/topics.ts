import type { IconDefinition } from '@fortawesome/fontawesome-common-types';
import { faCompass, faCreditCard, faFlask, faPaperPlane, faTag } from '@fortawesome/free-solid-svg-icons';
import { AB, CHECKOUT } from '../data';

// The Help Library's topics. In the CMS-wide library these are the menu groups; here they're the parts of Paywalls & Checkout
export type Topic = { id: string; name: string; icon: IconDefinition; blurb: string };

export const TOPICS: Topic[] = [
  { id: 'getting-started', name: 'Getting started', icon: faCompass, blurb: 'Change a paywall, and what each initiator does differently.' },
  { id: 'plans-and-discounts', name: 'Plans and discounts', icon: faTag, blurb: 'Which plans people see, how they look and the discounts on them.' },
  ...(CHECKOUT ? [{ id: 'checkout-and-success', name: 'Checkout and success', icon: faCreditCard, blurb: 'Where people pay, and what they see right after.' }] : []),
  { id: 'publishing', name: 'Publishing', icon: faPaperPlane, blurb: 'Go live now, pick a date or bring back an older version.' },
  // tests start in V2
  ...(AB ? [{ id: 'ab-tests', name: 'A/B tests', icon: faFlask, blurb: 'Try different versions of the same paywall.' }] : []),
];

export const topicById = (id: string) => TOPICS.find((t) => t.id === id);

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
