import { ButtonLink, Empty } from '../components/ui';

export function NoAccess() {
  return (
    <Empty wholePage title="Your role can’t open this page">
      <p>Ask an admin if you need access for your work.</p>
      <ButtonLink to="/" tone="primary">Back to dashboard</ButtonLink>
    </Empty>
  );
}
