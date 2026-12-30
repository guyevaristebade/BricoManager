'use client';

import { createContext, useCallback, useContext, useRef, useState } from 'react';

type Toast = { message: string; error: boolean } | null;
const ToastContext = createContext<(message: string, error?: boolean) => void>(() => {});

export function ToastProvider({ children }: { children: React.ReactNode }) {
    const [toast, setToast] = useState<Toast>(null);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const show = useCallback((message: string, error = false) => {
        clearTimeout(timer.current);
        setToast({ message, error });
        timer.current = setTimeout(() => setToast(null), error ? 7000 : 3500);
    }, []);

    return (
        <ToastContext value={show}>
            {children}
            <div className="toast-region" role="status">
                {toast && <p className={toast.error ? 'toast toast-error' : 'toast'}>{toast.message}</p>}
            </div>
        </ToastContext>
    );
}

export const useToast = () => useContext(ToastContext);
