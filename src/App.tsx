import { Shell } from './components/Shell';
import { Switcher } from './components/Switcher';
import { Compare, FullPreview } from './components/PreviewPanel';
import { PublishDrawer, Toast } from './components/Publish';
import { History } from './components/History';
import { Hub } from './pages/Hub';
import { Overview } from './pages/Overview';
import { Editor } from './pages/Editor';
import { TestDialog } from './components/TestDialog';
import { ApplyDialog } from './components/ApplyDialog';
import { useStore } from './store';
import { AB, type InitiatorId } from './data';

export function App() {
  const route = useStore((s) => s.route);
  const full = useStore((s) => s.pv.full);
  const compare = useStore((s) => s.pv.compare);
  const publishOpen = useStore((s) => s.publishOpen);
  const historyOpen = useStore((s) => s.historyOpen);
  const testOpen = useStore((s) => s.testOpen);
  const applyFrom = useStore((s) => (s.canEdit && s.route !== 'hub' && s.applyFrom && Object.keys(s.overrides[s.applyFrom] ?? {}).length ? s.applyFrom : null));
  const scope = useStore((s) => s.scope);
  return (
    <>
      <Shell>{route === 'hub' ? <Hub /> : route === 'overview' ? <Overview /> : <Editor />}</Shell>
      <Switcher />
      {AB && route === 'editor' && compare ? <Compare /> : route === 'editor' && full ? <FullPreview /> : null}
      {AB && route === 'editor' && testOpen && scope !== 'default' && scope !== 'profile' && <TestDialog scope={scope as InitiatorId} />}
      {applyFrom && <ApplyDialog key={applyFrom} from={applyFrom} />}
      {publishOpen && <PublishDrawer />}
      {historyOpen && route !== 'hub' && <History id={historyOpen} />}
      <Toast />
    </>
  );
}
