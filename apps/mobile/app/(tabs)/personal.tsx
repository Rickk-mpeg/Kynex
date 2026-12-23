import { Dashboard } from '../../src/personal/Dashboard';
import { useSession } from '../../src/features/session';
export default function Personal() {
  const { account } = useSession();
  return account ? <Dashboard key={account.id} owner={account.id} /> : null;
}
export { RouteError as ErrorBoundary } from '../../src/ui/RouteError';
