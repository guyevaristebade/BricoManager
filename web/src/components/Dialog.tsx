'use client';

import { useEffect, useId, useRef } from 'react';
import { Form } from './Form';

export function Dialog({
    title,
    onClose,
    children,
}: {
    title: string;
    onClose: () => void;
    children: React.ReactNode;
}) {
    const dialog = useRef<HTMLDialogElement>(null);
    const id = useId();

    useEffect(() => {
        const element = dialog.current;
        element?.showModal();
        return () => element?.close();
    }, []);

    return (
        <dialog
            ref={dialog}
            className="dialog"
            aria-labelledby={id}
            onCancel={(event) => {
                // Le sélecteur de fichier émet aussi « cancel »
                if (event.target !== event.currentTarget) return;
                event.preventDefault();
                onClose();
            }}
        >
            <header>
                <h2 id={id}>{title}</h2>
                <button type="button" className="button-plain" onClick={onClose}>
                    Fermer
                </button>
            </header>
            {children}
        </dialog>
    );
}

interface ConfirmProps {
    title: string;
    text: string;
    action: string;
    onConfirm: () => Promise<unknown>;
    onClose: () => void;
}
export const Confirm = ({ title, text, action, onConfirm, onClose }: ConfirmProps) => (
    <Dialog title={title} onClose={onClose}>
        <Form submitLabel={action} danger onSubmit={onConfirm}>
            <p>{text}</p>
        </Form>
    </Dialog>
);
