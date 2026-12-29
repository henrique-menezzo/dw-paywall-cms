import { PageBar } from './Shell';
import { GROUP } from '../menu';
import { HOME } from '../data';
import { useStore } from '../store';

export function Crumbs({ here }: { here?: string }) {
  const go = useStore((s) => s.go);
  return <PageBar crumbs={here ? [{ label: GROUP }, { label: HOME, to: '/lifecycle/paywalls', go: () => go('overview') }, { label: here }] : [{ label: GROUP }, { label: HOME }]} />;
}
