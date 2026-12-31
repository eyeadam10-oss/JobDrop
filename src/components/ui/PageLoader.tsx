// Pages load when they are first opened (React.lazy in App.tsx), so the first visit downloads less.
// These show while a page is loading, and if it couldn't be loaded.
import { Component, type ReactNode } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { cardClass, primaryButtonClass } from './styles';
import { cx } from '@/lib/utils';

/** A spinner while a page loads. */
export function PageLoading({ fullScreen = false }: { fullScreen?: boolean }) {
  return (
    <div className={cx('flex items-center justify-center', fullScreen ? 'min-h-screen bg-ink-50 dark:bg-ink-950' : 'py-24')}>
      <Loader2 className="h-6 w-6 animate-spin text-accent-600 dark:text-accent-400" aria-label="Loading" />
    </div>
  );
}

interface BoundaryProps {
  children: ReactNode;
  /** Changes when the visitor goes to another page, so a page that failed can be tried again. */
  resetKey: string;
}

/** Shows "This page couldn't load" (with a Refresh button) instead of a blank screen if a page's files can't be downloaded. */
export class PageLoadBoundary extends Component<BoundaryProps, { failed: boolean; key: string }> {
  state = { failed: false, key: this.props.resetKey };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  static getDerivedStateFromProps(props: BoundaryProps, state: { failed: boolean; key: string }) {
    return props.resetKey === state.key ? null : { failed: false, key: props.resetKey };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className={cx(cardClass, 'mx-auto max-w-md p-6 text-center')}>
        <p className="font-semibold text-ink-900 dark:text-white">This page couldn&apos;t load.</p>
        <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">Check your connection, then refresh the page.</p>
        <button type="button" onClick={() => window.location.reload()} className={cx(primaryButtonClass, 'mt-4 px-4 py-2.5 text-sm')}>
          <RefreshCw className="h-4 w-4" /> Refresh
        </button>
      </div>
    );
  }
}
