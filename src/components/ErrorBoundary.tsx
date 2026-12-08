import React from 'react';
import { RotateCcw } from 'lucide-react';

interface Props {
  children: React.ReactNode;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error('zuzo: unhandled UI error', error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex h-full min-h-screen flex-col items-center justify-center gap-4 bg-bg px-6 text-center text-ink">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface2 text-2xl">⚠️</div>
        <h1 className="text-lg font-bold">مشکلی پیش آمد</h1>
        <p className="max-w-sm text-sm leading-7 text-muted">
          بخشی از برنامه با خطا مواجه شد. داده‌های گفتگوهای شما ذخیره شده‌اند.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="tap flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-medium text-[var(--accent-ink)]"
        >
          <RotateCcw size={16} /> بارگذاری مجدد
        </button>
      </div>
    );
  }
}
