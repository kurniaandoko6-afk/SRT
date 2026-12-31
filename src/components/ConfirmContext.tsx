import { createContext, useCallback, useContext, useState } from 'react';
import { Modal } from './Modal';

interface ConfirmState {
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  resolve: (value: boolean) => void;
}

interface ToastState {
  id: number;
  type: 'ok' | 'err';
  text: string;
}

interface ConfirmContextValue {
  askConfirm: (message: string, options?: { title?: string; confirmLabel?: string; danger?: boolean }) => Promise<boolean>;
  notify: (text: string, type?: 'ok' | 'err') => void;
}

const ConfirmContext = createContext<ConfirmContextValue>({
  askConfirm: async () => true,
  notify: () => {},
});

export function useDialog() {
  return useContext(ConfirmContext);
}

export function DialogProvider({ children }: { children: React.ReactNode }) {
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const askConfirm = useCallback(
    (message: string, options?: { title?: string; confirmLabel?: string; danger?: boolean }) => {
      return new Promise<boolean>((resolve) => {
        setConfirmState({
          title: options?.title || 'Konfirmasi',
          message,
          confirmLabel: options?.confirmLabel || 'Ya, Lanjutkan',
          danger: options?.danger ?? false,
          resolve,
        });
      });
    },
    []
  );

  const notify = useCallback((text: string, type: 'ok' | 'err' = 'err') => {
    const id = Date.now();
    setToast({ id, type, text });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3500);
  }, []);

  const closeConfirm = (result: boolean) => {
    if (confirmState) {
      confirmState.resolve(result);
      setConfirmState(null);
    }
  };

  return (
    <ConfirmContext.Provider value={{ askConfirm, notify }}>
      {children}
      <Modal
        open={Boolean(confirmState)}
        onClose={() => closeConfirm(false)}
        title={confirmState?.title || 'Konfirmasi'}
        maxWidthClass="max-w-sm"
      >
        {confirmState && (
          <div className="space-y-5">
            <p className="text-sm text-slate-700 leading-relaxed">{confirmState.message}</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => closeConfirm(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => closeConfirm(true)}
                className={`px-4 py-2 text-xs font-semibold text-white rounded-lg cursor-pointer ${
                  confirmState.danger
                    ? 'bg-red-700 hover:bg-red-800'
                    : 'bg-[#0B2545] hover:bg-[#10325C]'
                }`}
              >
                {confirmState.confirmLabel}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {toast && (
        <div className="fixed bottom-5 right-5 z-[60] max-w-sm">
          <div
            className={`px-4 py-3 rounded-xl border shadow-lg text-xs font-medium ${
              toast.type === 'err'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}
