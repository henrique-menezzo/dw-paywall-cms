import { createContext, useContext } from 'react';
import type { Theme } from '../store';

export const B = import.meta.env.BASE_URL + 'img/';
export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

export function I({ n, s = 20 }: { n: 'x' | 'check' | 'check-circle' | 'lock' | 'shield' | 'chev' | 'menu' | 'apple' | 'google' | 'search' | 'play' | 'back' | 'card' | 'download' | 'film' | 'bookmark' | 'share' | 'arrow'; s?: number }) {
  const p = { width: s, height: s, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  if (n === 'x') return <svg {...p}><path d="M6 6l12 12M18 6L6 18" /></svg>;
  if (n === 'check') return <svg {...p} strokeWidth={2.4}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
  if (n === 'check-circle') return <svg {...p}><circle cx="12" cy="12" r="10" /><path d="M7.8 12.3l3 3 5.4-6" /></svg>;
  if (n === 'lock') return <svg {...p}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>;
  if (n === 'shield') return <svg {...p}><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></svg>;
  if (n === 'back') return <svg {...p} viewBox="0 0 20 20" strokeWidth={1.5}><path d="M12 4L6 10L12 16" /></svg>;
  if (n === 'card') return <svg {...p}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18" /></svg>;
  if (n === 'download') return <svg {...p}><path d="M12 3v12M7 10.5l5 5 5-5M3 20.5h18" /></svg>;
  if (n === 'arrow') return <svg {...p}><path d="M4 12h16M14 6l6 6-6 6" /></svg>;
  if (n === 'film') return <svg {...p}><rect x="3" y="3" width="18" height="18" rx="1.5" /><path d="M8 3v18M16 3v18M3 9h5M3 15h5M16 9h5M16 15h5M8 12h8" /></svg>;
  if (n === 'bookmark') return <svg {...p}><path d="M6 3h12v18l-6-5-6 5z" /></svg>;
  if (n === 'share') return <svg {...p}><path d="M12 15V3M8 6.5L12 3l4 3.5M7 10H4.5v11h15V10H17" /></svg>;
  if (n === 'chev') return <svg {...p}><path d="M6 9l6 6 6-6" /></svg>;
  if (n === 'menu') return <svg {...p}><path d="M4 7h16M4 12h16M4 17h16" /></svg>;
  if (n === 'search') return <svg {...p}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>;
  if (n === 'play') return <svg {...p} fill="currentColor" stroke="none"><path d="M8 5.5v13l11-6.5z" /></svg>;
  if (n === 'apple')
    return (
      <svg width={s} height={s} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
        <path d="M16.4 12.6c0-2.4 2-3.6 2.1-3.7-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-1.9-.9-3.2-.8-1.6 0-3.1 1-4 2.4-1.7 3-.4 7.4 1.2 9.8.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.1-.8 1.5 0 1.9.8 3.2.8 1.3 0 2.2-1.2 3-2.4.9-1.4 1.3-2.7 1.3-2.8 0 0-2.5-1-2.5-3.9zM14 5.5c.7-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1 .1 2.1-.6 2.8-1.4z" />
      </svg>
    );
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" aria-hidden>
      <path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.7 3.3-8z" />
      <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.1a11 11 0 0 0 0 9.8z" />
      <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z" />
    </svg>
  );
}

export const ThemeCtx = createContext<Theme>('light');

// dark = the black wordmark. On a dark-theme paywall it turns white; the site headers are always dark already.
// plus = the DAILYWIRE+ mark the article sheet uses (no flag, red plus)
export function Logo({ dark = true, h = 14, w, plus }: { dark?: boolean; h?: number; w?: number; plus?: boolean }) {
  const theme = useContext(ThemeCtx);
  if (theme === 'dark') dark = false;
  return <img className="dw-logo" src={`${B}dw-${plus ? 'plus' : 'wordmark'}-${dark ? 'dark' : 'light'}.svg`} alt={plus ? 'Daily Wire+' : 'Daily Wire'} style={w ? { width: w, height: 'auto' } : { height: h }} />;
}
