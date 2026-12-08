import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useStore } from '../lib/store';
import { cn } from '../lib/utils';

export function Toaster() {
  const { toasts, dismissToast } = useStore();
  if (!toasts.length) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[90] flex flex-col items-center gap-2 px-4 pt-[calc(env(safe-area-inset-top,0px)+10px)]">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={cn(
            'pointer-events-auto flex w-full max-w-md items-start gap-2 rounded-2xl border px-3.5 py-2.5 text-[0.82rem] shadow-lift animate-fade-up',
            toast.kind === 'error'
              ? 'border-red-500/30 bg-red-500/10 text-red-200 dark:text-red-200'
              : 'border-line bg-surface text-ink',
          )}
        >
          {toast.kind === 'error' ? (
            <AlertCircle size={16} className="mt-0.5 shrink-0 text-red-400" />
          ) : toast.kind === 'success' ? (
            <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-400" />
          ) : (
            <Info size={16} className="mt-0.5 shrink-0 text-accent" />
          )}
          <span className="flex-1 leading-6">{toast.message}</span>
          <button type="button" onClick={() => dismissToast(toast.id)} aria-label="بستن پیام">
            <X size={14} className="opacity-60" />
          </button>
        </div>
      ))}
    </div>
  );
}
