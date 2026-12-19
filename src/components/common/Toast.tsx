import React from 'react';

export interface ToastData {
  id: string;
  title: string;
  message: string;
  type?: 'success' | 'info' | 'error';
}

interface ToastProps {
  toasts: ToastData[];
  onDismiss: (id: string) => void;
}

export const Toast: React.FC<ToastProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 left-3 right-3 sm:left-auto sm:bottom-6 sm:right-6 z-50 flex flex-col gap-2 max-w-[calc(100vw-1.5rem)] sm:max-w-sm sm:w-full pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto bg-white rounded-xl border border-neutral-border p-3.5 sm:p-4 shadow-xl flex items-start gap-3 animate-in slide-in-from-bottom-5 duration-200"
        >
          <span
            className={`material-symbols-outlined text-xl shrink-0 ${
              t.type === 'error'
                ? 'text-rose-500'
                : t.type === 'info'
                ? 'text-blue'
                : 'text-emerald-500'
            }`}
          >
            {t.type === 'error' ? 'error' : t.type === 'info' ? 'info' : 'check_circle'}
          </span>
          <div className="flex-1 min-w-0">
            <h4 className="font-heading font-bold text-sm text-navy break-words">{t.title}</h4>
            <p className="text-xs text-neutral-muted mt-0.5 leading-relaxed break-words">{t.message}</p>
          </div>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            aria-label="Tutup notifikasi"
            className="min-w-[36px] min-h-[36px] -mr-1 -mt-1 rounded-lg text-neutral-muted hover:text-navy hover:bg-slate-100 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-base">close</span>
          </button>
        </div>
      ))}
    </div>
  );
};
