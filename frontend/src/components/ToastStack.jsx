import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export default function ToastStack({ toasts, onDismiss }) {
  if (!toasts || toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Live system toast notifications"
      className="pointer-events-none fixed right-5 bottom-5 z-[1800] flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
    >
      {toasts.map((toast) => {
        const isDanger = toast.tone === 'danger';
        const isSuccess = toast.tone === 'success';
        const Icon = isDanger ? AlertTriangle : isSuccess ? CheckCircle2 : Info;
        const borderTone = isDanger
          ? 'border-red-500/60 bg-red-950/95 text-red-100'
          : isSuccess
            ? 'border-emerald-500/60 bg-emerald-950/95 text-emerald-100'
            : 'border-sky-500/50 bg-slate-900/95 text-slate-100';

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-start justify-between gap-3 rounded-2xl border p-3.5 shadow-2xl backdrop-blur-xl transition ${borderTone}`}
          >
            <div className="flex items-start gap-2.5">
              <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="text-xs font-extrabold tracking-wide uppercase">
                  {toast.title}
                </p>
                <p className="mt-0.5 text-xs opacity-90">{toast.message}</p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Dismiss toast"
              onClick={() => onDismiss(toast.id)}
              className="rounded-lg p-1 text-slate-300 hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
