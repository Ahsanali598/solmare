import { Component, type ReactNode } from 'react';
import { Button, Empty } from '../components/ui';
import { reportError } from '../lib/errorReports';

/** Shows a way out instead of a blank page when something unexpected breaks. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError = () => ({ broken: true });

  componentDidCatch(error: unknown) { reportError(error); }

  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <Empty title="Something went wrong" wholePage>
        <p>Your saved work is safe. Reload the page to carry on.</p>
        <Button tone="primary" onClick={() => window.location.reload()}>Reload page</Button>
      </Empty>
    );
  }
}
