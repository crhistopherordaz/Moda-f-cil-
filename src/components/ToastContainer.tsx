import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { ToastMessage } from '../types';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="no-print fixed top-16 right-4 left-4 sm:left-auto sm:w-96 z-50 flex flex-col gap-2 pointer-events-none"
    >
      {toasts.map((toast) => {
        const isSuccess = toast.type === 'success';
        const isError = toast.type === 'error';
        const isWarning = toast.type === 'warning';

        const containerStyle = isSuccess
          ? 'bg-white border-teal-200 text-slate-900 shadow-lg shadow-teal-900/10'
          : isError
          ? 'bg-white border-red-200 text-slate-900 shadow-lg shadow-red-900/10'
          : isWarning
          ? 'bg-white border-orange-200 text-slate-900 shadow-lg shadow-orange-900/10'
          : 'bg-white border-purple-200 text-slate-900 shadow-lg shadow-purple-900/10';

        const iconBg = isSuccess
          ? 'bg-teal-50 text-[#14B8A6]'
          : isError
          ? 'bg-red-50 text-red-500'
          : isWarning
          ? 'bg-orange-50 text-[#FB923C]'
          : 'bg-purple-50 text-[#8B5CF6]';

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto animate-slide-up flex items-start gap-3 rounded-2xl border p-3.5 ${containerStyle}`}
          >
            <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${iconBg}`}>
              {isSuccess && <CheckCircle2 className="h-5 w-5" />}
              {isError && <XCircle className="h-5 w-5" />}
              {isWarning && <AlertTriangle className="h-5 w-5" />}
              {!isSuccess && !isError && !isWarning && <Info className="h-5 w-5" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-900">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Cerrar notificación"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
