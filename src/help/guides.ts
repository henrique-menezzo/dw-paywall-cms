import { AB_CHECKOUT, AB, CHECKOUT, EDITION, HOME, PRICES } from '../data';
import { useAuthored } from './authored';
import { topicById, type Topic } from './topics';

export type Shot = { src: string; alt: string; w?: number; h?: number };
export type Block =
  | { t: 'p'; text: string }
  | { t: 'h'; text: string; /** from a pasted doc: 1 for its title */ level?: number }
  | { t: 'steps'; items: string[] }
  | { t: 'list'; items: string[] }
  | { t: 'defs'; items: [string, string][] }
  | { t: 'callout'; tone: 'tip' | 'warn' | 'note'; text: string; emoji?: string }
  | { t: 'shots'; shots: Shot[] }
  | { t: 'more'; title: string; blocks: Block[] }
  | { t: 'video'; src: string; name: string };

/** Where a step happens. `to` is a place in Paywalls & Checkout (see place.ts), `target` a data-help anchor on it. */
export type Where = { to: string; target: string };

export type Section = { id: string; title: string; blocks: Block[]; where?: Where; /** editor placeholder */ hint?: string };

export type Guide = {
  id: string;
  topic: string;
  /** its short name in menus and breadcrumbs. A guide written in the editor goes by its title */
  name?: string;
  title: string;
  intro: string;
  updated: string; // ISO date
  sections: Section[];
  /** a guide pasted from a doc: text that sits above the steps, or the whole guide when it has none */
  body?: Block[];
  outro?: { emoji: string; title: string; text: string };
};

// every screenshot is the prototype itself at 1280×760, taken at 1.5x. Each version has its own, since the screens change.
// V4 only has the ones about tests and takes the rest from V3
const files = import.meta.glob('../assets/guides/*/*.webp', { eager: true, import: 'default' }) as Record<string, string>;
const file = (name: string) => files[`../assets/guides/v${EDITION}/${name}.webp`] ?? files[`../assets/guides/v3/${name}.webp`];
const shot = (name: string, alt: string): Block => ({ t: 'shots', shots: [{ src: file(name), alt, w: 1920, h: 1140 }] });
const p = (text: string): Block => ({ t: 'p', text });
const steps = (...items: (string | false)[]): Block => ({ t: 'steps', items: items.filter((x) => x !== false) });
const defs = (...items: [string, string][]): Block => ({ t: 'defs', items });
const note = (text: string): Block => ({ t: 'callout', tone: 'note', text });
const tip = (text: string): Block => ({ t: 'callout', tone: 'tip', text });
const warn = (text: string): Block => ({ t: 'callout', tone: 'warn', text });

const LIST = '/lifecycle/paywalls';
const ANY = `${LIST}/any`;
// with one tab, the paywall is all there is, so nobody has to go to it first
const TO_PLANS = CHECKOUT ? 'On the **Paywall** tab, go to **Plans**' : 'Go to **Plans**';

// when: false leaves a guide, a step or a line out of the versions that don't have it yet
type Some<T> = T & { when?: boolean };
type Written = Some<Omit<Guide, 'sections'> & { sections: Some<Omit<Section, 'blocks'> & { blocks: (Block | false)[] }>[] }>;
const here = (list: Written[]): Guide[] =>
  list
    .filter((g) => g.when !== false)
    .map(({ when: _, ...g }) => ({ ...g, sections: g.sections.filter((s) => s.when !== false).map(({ when: _, ...s }) => ({ ...s, blocks: s.blocks.filter((b) => b !== false) })) }));

const MAIN: Written[] = [
  {
    id: 'change-a-paywall',
    topic: 'getting-started',
    name: 'Paywalls',
    title: 'Change a paywall',
    intro: 'Pick a paywall, change what people see on it and put it live.',
    updated: '2026-12-29',
    sections: [
      {
        id: 'pick',
        title: 'Pick an initiator',
        where: { to: LIST, target: 'initiators' },
        blocks: [
          p('An initiator is what someone did right before the paywall opened, like pressing play on a members-only movie.'),
          steps(
            'In the sidebar, open **Ads and Lifecycle** and click **' + HOME + '**.',
            'Click the initiator you want to change. For a movie, that’s **Movie**.',
            'To change all of them at once, click **Default settings** at the top.',
          ),
          shot('list', 'Every initiator is in this list. Click one to open it.'),
          tip('Already inside one? Click the arrow next to its name to jump to another.'),
        ],
      },
      {
        id: 'preview',
        title: 'Look at it the way people do',
        where: { to: ANY, target: 'preview-who' },
        blocks: [
          p('The preview shows the paywall as it is on the site. It changes while you type.'),
          steps(
            'Pick **No account** or **Account**. With an account, you also pick the plan they have.',
            CHECKOUT ? 'Turn on **Express Checkout** to see it for someone with a saved card.' : 'With the pop-up, turn on **Express Checkout** to see it for someone with a saved card.',
            'Use the icons on the right for light or dark, phone or desktop, and full screen.',
            CHECKOUT && 'Click the names under the preview, like **Paywall** or **Checkout**, to go from one screen to the next.',
          ),
          shot('preview', CHECKOUT ? 'Pick who you’re looking at above the preview, and the screen below it.' : 'Pick who you’re looking at above the preview.'),
          tip('Click a title or a line of text in the preview and its field opens on the right.'),
        ],
      },
      {
        id: 'paywall',
        title: 'Change the paywall',
        where: { to: `${ANY}?tab=paywall`, target: 'paywall.layout' },
        blocks: [
          steps(
            CHECKOUT && 'Open the **Paywall** tab.',
            'Under **What people see**, pick how it opens.',
            'Under **Text**, change the title, the button and the small line.',
          ),
          defs(
            ['Pop-up', 'Opens in the middle of the page.'],
            ['Drawer', 'Comes up from the bottom, with the text on top and the plans below.'],
            ['Split drawer', 'Comes up from the bottom, with the text on the left and the plans on the right.'],
          ),
          shot('layout', CHECKOUT ? 'Pick how the paywall opens on the Paywall tab.' : 'Pick how the paywall opens. The text is right below it.'),
          note('“Pop-up shown to” is how many people get the pop-up. Everyone else gets the drawer.'),
        ],
      },
      {
        id: 'plan',
        title: 'Change a plan',
        where: { to: `${ANY}?tab=paywall&plan=insider_plus`, target: 'plan.insider_plus.title' },
        blocks: [
          steps(
            `${TO_PLANS} and click the plan.`,
            'Change its title, description, button, badge or discount.',
            'Click **Paywall** at the top to go back to the list of plans.',
          ),
          shot('plan', 'A plan opens in the same place, with its own text and price.'),
        ],
      },
      {
        id: 'checkout',
        when: CHECKOUT,
        title: 'Change checkout',
        where: { to: `${ANY}?tab=checkout`, target: 'checkout.methods' },
        blocks: [
          steps('Open the **Checkout** tab.', 'Under **Payment methods**, pick the ways people can pay.', 'With **Express Checkout** on, people pay on the paywall, so everything is in the **Paywall** tab.'),
          shot('checkout', 'The Checkout tab has the ways to pay.'),
        ],
      },
      {
        id: 'success',
        when: CHECKOUT,
        title: 'Change the success screen',
        where: { to: `${ANY}?tab=success`, target: 'checkout.success' },
        blocks: [
          steps('Open the **Success** tab.', 'Change the message people see once they’ve paid.', 'Turn **Offer an upgrade** on or off.'),
          shot('success', 'The Success tab has the message and the upgrade offer.'),
        ],
      },
      {
        id: 'publish',
        title: 'Publish it',
        where: { to: ANY, target: 'publish-bar' },
        blocks: [
          steps('Click **Publish** at the top right. It says how many changes are waiting.', 'Look over the list. Each line shows the old value and the new one.', 'Click **Publish** at the bottom.'),
          shot('publish', 'Everything you changed is listed before it goes live.'),
          warn('Nothing you change reaches the site until you publish.'),
        ],
      },
    ],
    outro: { emoji: '🎉', title: 'You’re done!', text: 'Your change is on dailywire.com in about a minute. If something looks off, History brings the old version back.' },
  },
  {
    id: 'overrides',
    topic: 'getting-started',
    name: 'Overrides',
    title: 'Change just one initiator',
    intro: 'Change something on just one initiator and that’s an override. The others stay the same.',
    updated: '2026-12-29',
    sections: [
      {
        id: 'make',
        title: 'Make the change',
        where: { to: `${LIST}/movie?tab=paywall`, target: 'paywall.title' },
        blocks: [
          p('Open the initiator and change any field. It turns blue, and a blue box at the top lists everything you changed there.'),
          shot('override-new', 'A blue field is different from Default.'),
          note('An override keeps its own value, even if someone changes Default later.'),
        ],
      },
      {
        id: 'compare',
        title: 'Compare it with Default',
        where: { to: ANY, target: 'overrides' },
        blocks: [
          steps(
            'Click a change in the blue box. The preview splits in two, with Default next to this initiator.',
            'Click **See all** to mark every change at once.',
            'Click **Show only** and its name, under the preview, to go back to one.',
          ),
          shot('diff', 'Click an override to see Default and Movie next to each other.'),
        ],
      },
      {
        id: 'find',
        title: 'Find them in the list',
        where: { to: LIST, target: 'initiators' },
        blocks: [
          steps(
            'Look at the **Overrides** column in the list. **None** means nothing was changed there.',
            'Click the number, like **3 overrides**, to read them right there.',
            'Click one to open the initiator on that change.',
          ),
          shot('list-open', 'Click the number to read the overrides without leaving the list.'),
        ],
      },
      {
        id: 'reset',
        title: 'Undo it',
        where: { to: ANY, target: 'overrides' },
        blocks: [
          steps('Click **Reset** next to the name of the field.', 'To drop them all, click **Reset all** in the blue box.'),
          tip('Reset all by mistake? Click Undo at the bottom of the screen. It stays there for 10 seconds.'),
        ],
      },
    ],
  },
  {
    id: 'copy-overrides',
    topic: 'getting-started',
    name: 'Copy overrides',
    title: 'Copy changes to other initiators',
    intro: 'Make the change once, then send it to the other paywalls that need it.',
    updated: '2026-12-29',
    sections: [
      {
        id: 'what',
        title: 'Choose what to copy',
        where: { to: ANY, target: 'apply' },
        blocks: [
          steps('Make your changes on one initiator.', 'In the blue box on the right, click **Apply to other initiators**.', 'Check what you want to copy. What you just changed is already checked.'),
          shot('apply', 'The left side is what gets copied.'),
        ],
      },
      {
        id: 'where',
        title: 'Choose where it goes',
        blocks: [
          steps('Under **To**, check one or more initiators.', 'Read the note next to each one. **Replaces 1 override** means it has its own value there, and yours takes its place.', 'Click **Apply** at the bottom.'),
          shot('apply-to', 'The right side is where it goes.'),
          tip('Click Undo at the bottom of the screen to take it back. It stays there for 10 seconds.'),
        ],
      },
      {
        id: 'publish',
        title: 'Publish it',
        where: { to: LIST, target: 'publish-bar' },
        blocks: [p('Open one of them to check how it looks. Then click **Publish** at the top right.')],
      },
    ],
  },
  {
    id: 'plans',
    topic: 'plans-and-discounts',
    name: 'Plans shown',
    title: 'Choose which plans people see',
    intro: 'Add plans, take them off, change their order and how they look.',
    updated: '2026-12-28',
    sections: [
      {
        id: 'order',
        title: 'Change the order or take one off',
        where: { to: `${ANY}?tab=paywall`, target: 'plans.list' },
        blocks: [
          steps(`${TO_PLANS}.`, 'Drag a plan up or down.', 'Click the **×** to take one off. It only leaves this paywall.'),
          shot('plans', 'Drag to change the order. The × takes a plan off.'),
          note('Article already comes with Articles, Articles + Video and Full Access, in that order.'),
          note('Members only see the plans above the one they have. Pick one of them above the preview and the list shows just those.'),
        ],
      },
      {
        id: 'add',
        title: 'Add a plan',
        where: { to: `${ANY}?tab=paywall`, target: 'add-plan' },
        blocks: [
          steps('Click **Add a plan**.', 'Pick one from the list. The price is next to each one.'),
          shot('add-plan', 'Your saved plans are in the same list, below the regular ones.'),
        ],
      },
      {
        id: 'upgrades',
        title: 'Choose the upgrades members can get',
        where: { to: `${ANY}?tab=paywall`, target: 'plans.list' },
        blocks: [
          p('Members get offered the plans in this list that are above the one they have. To offer only Annual, leave only Annual in the list.'),
          steps('Above the preview, pick **Account** and the plan they have, like **Monthly**.', 'Click the **×** on the upgrades you don’t want to offer.'),
          shot('upgrades', 'Here, Monthly members can only move up to Annual.'),
        ],
      },
      {
        id: 'preselect',
        title: 'Pick the one that’s already selected',
        where: { to: `${ANY}?tab=paywall`, target: 'plans.preselect' },
        blocks: [p('Under **Pre-selected plan**, choose the plan that’s selected when the paywall opens. **The first plan** always uses the one at the top.')],
      },
      {
        id: 'text',
        title: 'Change its text and badge',
        where: { to: `${ANY}?tab=paywall&plan=insider_plus`, target: 'plan.insider_plus.badge' },
        blocks: [
          steps('Click the plan to open it.', 'Change the title and the description.', 'Leave **Button** empty to use the same text as the rest of the paywall.', 'Under **Badge**, pick a color and type the text.'),
          shot('badge', 'The badge looks here the way it looks on the site.'),
          note('A black badge turns white in dark mode.'),
        ],
      },
      {
        id: 'price',
        title: 'See what it costs',
        where: { to: `${ANY}?tab=paywall&plan=all_access`, target: 'plan.all_access.price' },
        blocks: [
          p('Prices and upgrade offers are set in **Lifecycle Management**, the same for every initiator. You can see them here, but not change them.'),
          steps('Click the plan to open it.', 'Look under **Price**. If members pay less to upgrade, that price is there too.'),
          shot('price', 'All Access costs less for members who upgrade.'),
        ],
      },
      {
        id: 'display',
        when: PRICES,
        title: 'Choose how the price shows',
        where: { to: `${ANY}?tab=paywall&plan=insider_plus`, target: 'plan.insider_plus.display' },
        blocks: [
          steps('Click the plan to open it.', 'Under **Price shows as**, pick one of the three.'),
          shot('display', 'This changes how the price is written on the card. People pay the same.'),
        ],
      },
      {
        id: 'profile',
        title: 'Change the plans on Manage Membership',
        where: { to: `${LIST}/profile`, target: 'plans.list' },
        blocks: [
          p('**Profile** is the list of plans members see on Manage Membership.'),
          steps('In the list, click **Profile**, the last one.', 'Add plans, take them off or change their order.'),
          shot('profile', 'Profile has the plans on Manage Membership.'),
        ],
      },
    ],
  },
  {
    id: 'discounts',
    topic: 'plans-and-discounts',
    name: 'Discounts',
    title: 'Add a discount',
    intro: 'Give new people a lower price. It works for No account and Free. Type the offer code from Recurly and the rest fills in.',
    updated: '2026-12-29',
    sections: [
      {
        id: 'code',
        title: 'Add the code',
        where: { to: `${ANY}?tab=paywall&plan=insider_plus`, target: 'plan.insider_plus.discount' },
        blocks: [
          steps('Above the preview, pick **No account** or **Free**.', 'Open the plan.', 'Under **Discount**, click **Add a discount**. If there’s a code already, change it.', 'Type the code the way it is in Recurly.', 'Wait for the green check. The new price is right below it.'),
          shot('discount', 'The green check means Recurly has this code.'),
          warn('A code that isn’t in Recurly, or isn’t for that plan, has to be fixed before you can publish.'),
          tip('To take the discount off, click Remove next to the code.'),
        ],
      },
      {
        id: 'who',
        title: 'Know who gets it',
        where: { to: `${ANY}?tab=paywall&plan=all_access`, target: 'plan.all_access.price' },
        blocks: [
          p('Only **No account** and **Free** get this discount. With a member above the preview, like **Monthly**, the plan has no Discount field. It shows the **Upgrade offer**, which is set in **Lifecycle Management**.'),
          steps('Above the preview, pick **Free** to see the price with the discount.', 'Pick **Monthly** to see what members pay to upgrade.'),
        ],
      },
      {
        id: 'badge',
        when: CHECKOUT,
        title: 'Show it on the card',
        where: { to: `${ANY}?tab=paywall&plan=insider_plus`, target: 'plan.insider_plus.discountBadge' },
        blocks: [p('Turn on **Discount badge** to show the discount on the plan’s card.')],
      },
      {
        id: 'everywhere',
        title: 'Use it on every paywall',
        where: { to: `${LIST}/default?tab=paywall&plan=insider_plus`, target: 'plan.insider_plus.discount' },
        blocks: [
          steps('In the list, click **Default settings**.', 'Open the plan and add the code there.'),
          shot('discount-default', 'A discount on Default reaches every initiator.'),
          note('Initiators that already have their own discount keep it.'),
        ],
      },
    ],
  },
  {
    id: 'saved-plans',
    topic: 'plans-and-discounts',
    name: 'Saved plans',
    title: 'Save a plan and use it again',
    intro: 'Keep a plan with its text, badge and discount, ready for any other paywall.',
    updated: '2026-12-28',
    sections: [
      {
        id: 'save',
        title: 'Save it',
        where: { to: `${LIST}/movie?tab=paywall&plan=insider_plus`, target: 'save-plan' },
        blocks: [
          steps('Open the plan and set it up the way you want.', 'Click **Save plan** at the top. It changes to **In your saved plans**.'),
          shot('save-plan', 'Save plan is at the top, next to the way back.'),
        ],
      },
      {
        id: 'use',
        title: 'Use it on another paywall',
        where: { to: `${ANY}?tab=paywall`, target: 'add-plan' },
        blocks: [
          steps('Open the other initiator and click **Add a plan**.', 'Pick it under **Saved plans**.'),
          shot('saved-plans', 'The text, the badge and the discount come with it.'),
          note('A plan shows once on a paywall. If it’s already there, the saved one takes its place.'),
        ],
      },
    ],
  },
  {
    id: 'offer-cards',
    when: CHECKOUT,
    topic: 'plans-and-discounts',
    name: 'Offer cards',
    title: 'Set up a Manage Membership offer',
    intro: 'The card members see on Manage Membership, with an offer to move up.',
    updated: '2026-12-22',
    sections: [
      {
        id: 'who',
        title: 'Pick who sees it and what they get',
        where: { to: `${LIST}/manageMembershipOffer?tab=offer`, target: 'offer-card' },
        blocks: [
          steps('In the list, click **Manage Membership offer**.', 'Turn on **Show this card**.', 'Under **Who sees it**, pick the plans.', 'Under **Upgrades them to**, pick the plan they move up to. What they pay is right below it.'),
          shot('offer', 'The preview shows the card on Manage Membership.'),
          note('The offer itself is set in Lifecycle Management. Here you change the card.'),
        ],
      },
      {
        id: 'look',
        title: 'Change the image and the text',
        where: { to: `${LIST}/manageMembershipOffer?tab=offer`, target: 'offer-text' },
        blocks: [
          steps('Click **Replace** to change the image. Use 16:9, 1920×1080 or larger.', 'Under the image, write what it says for people who can’t see it.', 'Change the badge, the headline, the details and the button.'),
          shot('offer-text', 'Prices in the text are checked against checkout.'),
          tip('If a price in the text is wrong, the field shows the right one.'),
        ],
      },
      {
        id: 'more',
        title: 'Add or delete a card',
        blocks: [p('At the bottom, click **Add another card** to make one for other members, or **Delete this card** to remove it.')],
      },
    ],
  },
  {
    id: 'checkout',
    when: CHECKOUT,
    topic: 'checkout-and-success',
    name: 'Checkout',
    title: 'Change what people see at checkout',
    intro: 'Pick the ways to pay and change the text around them.',
    updated: '2026-12-28',
    sections: [
      {
        id: 'methods',
        title: 'Pick the ways to pay',
        where: { to: `${ANY}?tab=checkout`, target: 'checkout.methods' },
        blocks: [
          steps('Open the **Checkout** tab.', 'Under **Payment methods**, click one to turn it on or off.', 'Change the heading above Apple Pay and Google Pay, if you need to.'),
          shot('checkout-default', 'The ones in black are on.'),
          note('Apple Pay shows in Safari. Google Pay shows in Chrome.'),
        ],
      },
      {
        id: 'saved',
        title: 'See it with a saved card',
        where: { to: `${ANY}?tab=paywall`, target: 'preview-who' },
        blocks: [
          p('Someone with a saved card picks a plan and pays on the paywall. There’s no checkout screen.'),
          steps('Above the preview, pick **Account** and turn on **Express Checkout**.', 'Change it in the **Paywall** tab. The **Checkout** tab is gone while the switch is on.'),
          shot('checkout-saved', 'With Express Checkout on, the payment is under the plans.'),
        ],
      },
      {
        id: 'members',
        title: 'Change it for members who upgrade',
        where: { to: `${ANY}?tab=paywall`, target: 'upgrade.cta' },
        blocks: [
          steps('Above the preview, pick **Account** and a paid plan.', 'Turn on **Express Checkout**.', 'At the end of the **Paywall** tab, under **When a member upgrades**, change the button and the two lines about the price.'),
          shot('checkout-member', 'Members see what they get back and what they pay today.'),
          note('{plan} and {discount} fill in for each person, so keep them in the text.'),
        ],
      },
    ],
  },
  {
    id: 'upsell',
    when: CHECKOUT,
    topic: 'checkout-and-success',
    name: 'Success screen',
    title: 'Offer an upgrade after checkout',
    intro: 'Right after someone subscribes, you can offer them the plans above theirs.',
    updated: '2026-12-28',
    sections: [
      {
        id: 'on',
        title: 'Turn the offer on or off',
        where: { to: `${ANY}?tab=success`, target: 'upgrade.offer' },
        blocks: [
          steps('Open the **Success** tab.', 'Under **Upsell**, turn on **Offer an upgrade**.', 'Change the heading, the plan label and the button.'),
          shot('upsell', 'With it on, people see the plans above the one they just got.'),
          note('With it off, people only see the message.'),
        ],
      },
      {
        id: 'message',
        title: 'Change the message',
        where: { to: `${ANY}?tab=success`, target: 'checkout.success' },
        blocks: [
          defs(['After subscribing', 'What new members see once they’ve paid. It shows with **No account** or **Free** above the preview.'], ['After upgrading', 'What the button says when a member upgrades. It shows with a paid plan, like **Monthly**.']),
          shot('upsell-off', 'This is the message on its own, with the offer turned off.'),
        ],
      },
    ],
  },
  {
    id: 'publish',
    topic: 'publishing',
    name: 'Publish',
    title: 'Publish now or pick a date',
    intro: 'Put your changes live right away, or choose when they start and end.',
    updated: '2026-12-24',
    sections: [
      {
        id: 'review',
        title: 'Check what’s waiting',
        where: { to: LIST, target: 'publish-bar' },
        blocks: [
          steps('Click **Publish** at the top right. It’s there as soon as you change something.', 'Each line shows the old value and the new one.', 'Click **See before and after** to look at both versions.'),
          shot('publish', 'Everything you changed is listed before it goes live.'),
        ],
      },
      {
        id: 'now',
        title: 'Publish now',
        blocks: [
          p('Keep **Publish now** selected and click **Publish** at the bottom. It’s live about a minute later.'),
          warn('If something is wrong, the button says how many things to fix. Click each one to go to it.'),
        ],
      },
      {
        id: 'schedule',
        title: 'Pick a date',
        blocks: [
          steps('Click **Schedule**.', 'Set when it **Starts**. Add an end if it’s only for a while.', 'Click **Schedule** at the bottom.'),
          shot('schedule', 'The end is optional.'),
          note('When it ends, the values you have today come back on their own. Times are in your time zone.'),
        ],
      },
      {
        id: 'cancel',
        title: 'Change or cancel a date',
        blocks: [steps('Click **1 scheduled** at the top right.', 'Click **Edit** or **Cancel**. If it already started, click **End now**.'), shot('scheduled', 'Everything with a date is in this list.')],
      },
    ],
  },
  {
    id: 'history',
    topic: 'publishing',
    name: 'History',
    title: 'Go back to an older version',
    intro: 'Every initiator keeps its old versions, so you can see what changed and bring one back.',
    updated: '2026-12-29',
    sections: [
      {
        id: 'open',
        title: 'See what changed',
        where: { to: ANY, target: 'history' },
        blocks: [
          steps('Open an initiator and click **History** at the top right.', 'Pick a version. You see when it went live and who published it.', 'The first preview is how it was. The second is how it is now.'),
          shot('history', 'Pick a version to see it next to what’s live now.'),
        ],
      },
      {
        id: 'back',
        title: 'Bring it back',
        blocks: [
          steps('Click **Go back to** and the date. Only this initiator goes back.', 'Click **Publish** to make it live.'),
          tip('If something changed on all of them, like a sale, go back from **Default settings**.'),
          warn('It replaces anything you changed here and haven’t published yet.'),
        ],
      },
    ],
  },
];

const TESTS: Written[] = [
  {
    id: 'ab-tests',
    topic: 'ab-tests',
    name: 'Run a test',
    title: 'Run an A/B test',
    intro: AB_CHECKOUT ? 'Show different versions of a paywall to different people, from paywall to success.' : 'Show different versions of a paywall to different people.',
    updated: '2026-12-29',
    sections: [
      {
        id: 'start',
        title: 'Start a test',
        where: { to: `${LIST}/episode`, target: 'test' },
        blocks: [
          steps('Open the initiator you want to test.', 'In the **A/B test** box, click **Start a test**. If it already has one, click **Edit test**.'),
          shot('test', 'The test is at the top, with every version and how many people get it.'),
        ],
      },
      {
        id: 'versions',
        title: 'Set up the versions',
        blocks: [
          steps('Give each version a name.', 'Under **Opens as**, pick Pop-up, Drawer or Split drawer.', 'Click **Add a version** to try one more. You can have up to four, counting the one people see today.'),
          shot('test-edit', 'Each line is a version.'),
        ],
      },
      {
        id: 'share',
        title: 'Decide how many people see each one',
        blocks: [p('Type a number under **Share**. They have to add up to 100%. Click **Split evenly** to give every version the same.')],
      },
      {
        id: 'edit',
        title: 'Change a version',
        where: { to: `${LIST}/episode?tab=paywall&v=b`, target: 'test' },
        blocks: [
          steps('Click the version in the **A/B test** box.', AB_CHECKOUT
              ? 'Change anything on **Paywall**, **Checkout** or **Success**. Only that version changes.'
              : `Change anything on its paywall. Only that version changes.${CHECKOUT ? ' Checkout and Success are the same for all of them.' : ''}`),
          shot('test-version', 'With a version selected, everything below is about that version.'),
        ],
      },
      {
        id: 'end',
        title: 'Start it, and end it',
        blocks: [
          steps('Click **Publish** to start the test.', 'When it’s time to stop, click **Edit test** and **End test**.', 'Pick the version everyone gets from now on, then publish again.'),
          shot('test-end', 'Pick the version that stays.'),
        ],
      },
    ],
  },
  {
    id: 'compare-versions',
    topic: 'ab-tests',
    name: 'Compare versions',
    title: 'Look at the versions side by side',
    intro: 'Every version on one screen, so it’s easy to see what’s different.',
    updated: '2026-12-29',
    sections: [
      {
        id: 'open',
        title: 'Open them together',
        where: { to: `${LIST}/episode`, target: 'compare' },
        blocks: [
          steps(
            'In the **A/B test** box, click **Compare side by side**.',
            CHECKOUT && 'Click the names at the bottom, like **Paywall** or **Checkout**. All the versions move together.',
            CHECKOUT && 'A dot means the versions are different on that screen.',
            !CHECKOUT && 'Click **Back to editing** at the top when you’re done.',
          ),
          shot('compare', CHECKOUT ? 'All the versions on the same screen of the flow.' : 'Every version of the paywall, next to each other.'),
        ],
      },
      {
        id: 'read',
        title: 'See what each one changes',
        blocks: [p('Under each version there’s a list of what it changes. Click **Edit** above it to change something.')],
      },
      {
        id: 'people',
        title: 'Check it for other people',
        blocks: [
          p(`At the top, switch between **No account** and **Account**, or turn on **Express Checkout**. It changes for all the versions at once.`),
          shot('compare-saved', 'The same three versions for someone with a saved card.'),
        ],
      },
    ],
  },
];

export const GUIDES: Guide[] = here([...MAIN, ...(AB ? TESTS : [])]);

/** Built-in guides, then what was written in the editor. While a draft is being previewed, it stands in for the guide. */
export const guideById = (id: string): Guide | undefined => {
  const a = useAuthored.getState();
  const g = (a.preview === id && a.drafts[id]) || a.published[id] || GUIDES.find((x) => x.id === id);
  // written in another version about something this one doesn't have
  return g && topicById(g.topic) ? g : undefined;
};
export const allGuides = (): Guide[] => {
  const a = useAuthored.getState();
  const ids = new Set([...GUIDES.map((g) => g.id), ...Object.keys(a.published), ...(a.preview ? [a.preview] : [])]);
  return [...ids].map(guideById).filter((g) => g !== undefined);
};
export const guidesIn = (topic: string) => allGuides().filter((g) => g.topic === topic);
export const guideName = (g: Guide) => g.name ?? (g.title.trim() || 'Untitled guide');
export const topicOf = (g: Guide): Topic => topicById(g.topic)!;
export const countOf = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** The intro, or for a pasted guide without one, its first sentences. */
export function guideSummary(g: Guide): string {
  if (g.intro.trim()) return g.intro;
  const first = [...(g.body ?? []), ...g.sections.flatMap((s) => s.blocks)].find((b) => b.t === 'p' && b.text.trim());
  const t = first && first.t === 'p' ? first.text.replace(/\*\*/g, '') : '';
  return t.length > 140 ? t.slice(0, t.lastIndexOf(' ', 136)) + '…' : t;
}

export const fmtDate = (iso: string) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

/* ---------- search ---------- */
const strip = (s: string) => s.replace(/\*\*/g, '');
export function blockText(b: Block): string {
  switch (b.t) {
    case 'p':
    case 'h':
    case 'callout':
      return strip(b.text);
    case 'steps':
    case 'list':
      return b.items.map(strip).join(' ');
    case 'defs':
      return b.items.map(([a, c]) => `${a}: ${c}`).join(' ');
    case 'shots':
      return b.shots.map((s) => s.alt).join(' ');
    case 'more':
      return `${b.title} ${b.blocks.map(blockText).join(' ')}`;
    case 'video':
      return b.name;
  }
}

export type Hit = { guide: Guide; section?: Section; snippet: string; score: number };

export function search(q: string): Hit[] {
  const tokens = q.toLowerCase().split(/\s+/).filter((t) => t.length > 1);
  if (!tokens.length) return [];
  const hits: Hit[] = [];
  for (const g of allGuides()) {
    const name = guideName(g);
    const head = `${g.title} ${name} ${g.intro} ${(g.body ?? []).map(blockText).join(' ')}`.toLowerCase();
    if (tokens.every((t) => head.includes(t))) {
      hits.push({ guide: g, snippet: guideSummary(g), score: 3 + (g.title.toLowerCase().includes(tokens[0]) ? 1 : 0) });
    }
    for (const s of g.sections) {
      const body = s.blocks.map(blockText).join(' ');
      const all = `${s.title} ${body} ${name}`.toLowerCase();
      if (!tokens.every((t) => all.includes(t))) continue;
      const lower = body.toLowerCase();
      const at = lower.indexOf(tokens[0]);
      let from = Math.max(0, at - 50);
      if (from > 0) from = body.indexOf(' ', from) + 1 || from;
      const snippet = (from > 0 ? '…' : '') + body.slice(from, from + 150).trim() + (from + 150 < body.length ? '…' : '');
      hits.push({ guide: g, section: s, snippet: at < 0 ? body.slice(0, 150) + '…' : snippet, score: s.title.toLowerCase().includes(tokens[0]) ? 2 : 1 });
    }
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, 24);
}
