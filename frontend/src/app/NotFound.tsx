import { ButtonLink, Empty } from '../components/ui';

export function NotFound() {
  return <Empty wholePage title="Page not found"><p>Check the address, or go back to the dashboard.</p><ButtonLink to="/" tone="primary">Back to dashboard</ButtonLink></Empty>;
}
