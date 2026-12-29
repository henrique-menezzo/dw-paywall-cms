import { useEffect, useRef } from 'react';
import { useStore } from '../store';
import { PreviewBar, SpotPicker } from './AuthorOverlays';
import { CommandPalette } from './CommandPalette';
import { GuideEditor } from './GuideEditor';
import { GuidePage } from './GuidePage';
import { Library } from './Library';
import { Lightbox, Spotlight } from './Overlays';
import { useRoute } from './router';

/** #/help: the library, a topic, a guide or the editor. */
export function HelpPages() {
  const route = useRoute();
  const [, b, c] = route.parts;
  const last = useRef(route.path);

  // the library is the full version of the panel, so the panel closes
  useEffect(() => {
    useStore.getState().closeHelp();
  }, []);
  useEffect(() => {
    if (last.current !== route.path && !b) window.scrollTo({ top: 0 });
    last.current = route.path;
  }, [route.path, b]);

  if (b === 'write' && c) return <GuideEditor route={route} id={c} />;
  return b ? <GuidePage route={route} id={b} /> : <Library route={route} />;
}

/** What sits on top of any page: the spotlight, the big picture, ⌘K, and the bars for writing a guide. */
export function HelpTools() {
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const s = useStore.getState();
      // a window of the CMS is open: the keys are its own
      if (s.lightbox || document.querySelector('dialog[open]')) return;
      const typing = (e.target as Element | null)?.closest?.('input, textarea, select, [contenteditable]');
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        s.setPalette(!s.palette);
      } else if (s.palette) {
        return;
      } else if (e.key === 'Escape' && s.help.open && !typing) {
        s.closeHelp();
        e.stopImmediatePropagation();
      } else if (e.key === '?' && !typing && s.ctx) {
        e.preventDefault();
        s.toggleHelp();
      }
    };
    addEventListener('keydown', on, true);
    return () => removeEventListener('keydown', on, true);
  }, []);
  return (
    <>
      <Spotlight />
      <Lightbox />
      <CommandPalette />
      <SpotPicker />
      <PreviewBar />
    </>
  );
}
