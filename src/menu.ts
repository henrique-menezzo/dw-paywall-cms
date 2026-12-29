import type { IconDefinition } from '@fortawesome/fontawesome-common-types';
import { faCheckToSlot, faFilm, faNewspaper, faScrewdriverWrench, faTableColumns, faUserShield } from '@fortawesome/free-solid-svg-icons';
import { faBillboard } from './components/Icon';
import { HOME } from './data';

// The CMS menu, the same one as in the Help Library prototype. Only Paywalls & Checkout opens here
export const GROUP = 'Ads and Lifecycle';
export const MENU: { name: string; icon: IconDefinition; items: string[] }[] = [
  { name: 'Content', icon: faFilm, items: ['Extras', 'Hosts', 'Movies', 'Resource Tags', 'Shop Items', 'Shorts', 'Shows', 'Chat'] },
  { name: 'Editorial', icon: faNewspaper, items: ['Cards', 'Embedded Videos', 'Live Blogs'] },
  { name: 'Election', icon: faCheckToSlot, items: ['Candidates', 'Races', 'Prediction Sources', 'Surveys', 'Duplicate Candidates', 'Election Games'] },
  {
    name: 'Page Management',
    icon: faTableColumns,
    items: ['Breaking News Banners', 'Carousels', 'External Links', 'Global Banners', 'Image Overrides', 'Modular Pages', 'Website Page Overrides'],
  },
  {
    name: GROUP,
    icon: faBillboard,
    items: ['Dynamic Benefits', 'Lifecycle Management', HOME, 'Modular Ads', 'Promo Items', 'Preroll Ads', 'Newsletters', 'Membership CTAs', 'Email Preferences'],
  },
  { name: 'CMS Admin', icon: faUserShield, items: ['User Management', 'CMS Users', 'Roles & Permissions', 'Promo Plans', 'Gift Coupon Codes'] },
  { name: 'CMS Config', icon: faScrewdriverWrench, items: ['Auto Fills', 'FAST Channels', 'Media Sizes', 'Parsely', 'Render Types', 'Resource Types', 'Apple Broadcast Channels'] },
];
