import { Shell } from './components/Shell';
import { Compare, FullPreview } from './components/PreviewPanel';
import { PublishDrawer, Toast } from './components/Publish';
import { History } from './components/History';
import { Overview } from './pages/Overview';
import { Editor } from './pages/Editor';
import { TestDialog } from './components/TestDialog';
import { ApplyDialog } from './components/ApplyDialog';
import { HelpPanel } from './help/HelpPanel';
import { HelpPages, HelpTools } from './help/Help';
import { useStore } from './store';
import { AB, type InitiatorId } from './data';

export function App() {
  const route = useStore((s) => s.route);
  const full = useStore((s) => s.pv.full);
  const compare = useStore((s) => s.pv.compare);
  const inHelp = route === 'help';
  const publishOpen = useStore((s) => s.publishOpen);
  const historyOpen = useStore((s) => s.historyOpen);
  const testOpen = useStore((s) => s.testOpen);
  const helpOpen = useStore((s) => s.help.open);
  const applyFrom = useStore((s) => (s.canEdit && s.applyFrom && Object.keys(s.overrides[s.applyFrom] ?? {}).length ? s.applyFrom : null));
  const scope = useStore((s) => s.scope);
  return (
    <>
      <Shell panel={helpOpen && !inHelp ? <HelpPanel /> : undefined}>{inHelp ? <HelpPages /> : route === 'overview' ? <Overview /> : <Editor />}</Shell>
      {AB && route === 'editor' && compare ? <Compare /> : route === 'editor' && full ? <FullPreview /> : null}
      {AB && route === 'editor' && testOpen && scope !== 'default' && scope !== 'profile' && <TestDialog scope={scope as InitiatorId} />}
      {applyFrom && !inHelp && <ApplyDialog key={applyFrom} from={applyFrom} />}
      {publishOpen && !inHelp && <PublishDrawer />}
      {historyOpen && !inHelp && <History id={historyOpen} />}
      <HelpTools />
      <Toast />
    </>
  );
}
