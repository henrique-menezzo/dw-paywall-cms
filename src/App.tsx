import { Shell } from './components/Shell';
import { Compare, FullPreview } from './components/PreviewPanel';
import { PublishDrawer, Toast } from './components/Publish';
import { Hub } from './pages/Hub';
import { Overview } from './pages/Overview';
import { Editor } from './pages/Editor';
import { TestDialog } from './components/TestDialog';
import { useStore } from './store';
import { AB, type InitiatorId } from './data';

export function App() {
  const route = useStore((s) => s.route);
  const full = useStore((s) => s.pv.full);
  const compare = useStore((s) => s.pv.compare);
  const publishOpen = useStore((s) => s.publishOpen);
  const testOpen = useStore((s) => s.testOpen);
  const scope = useStore((s) => s.scope);
  return (
    <>
      <Shell>{route === 'hub' ? <Hub /> : route === 'overview' ? <Overview /> : <Editor />}</Shell>
      {AB && route === 'editor' && compare ? <Compare /> : route === 'editor' && full ? <FullPreview /> : null}
      {AB && route === 'editor' && testOpen && scope !== 'default' && scope !== 'profile' && <TestDialog scope={scope as InitiatorId} />}
      {publishOpen && <PublishDrawer />}
      <Toast />
    </>
  );
}
