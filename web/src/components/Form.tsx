'use client';

import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import { ApiError } from '@/lib/api';

type Errors = Record<string, string>;
const ErrorsContext = createContext<Errors>({});

interface FormProps {
    submitLabel: string;
    onSubmit: (data: FormData) => Promise<unknown>;
    danger?: boolean;
    children?: React.ReactNode;
    actions?: React.ReactNode;
}

// Affiche chaque erreur de l'API sous le champ concerné, ou en haut si elle n'en vise aucun.
export function Form({ submitLabel, onSubmit, danger, children, actions }: FormProps) {
    const [errors, setErrors] = useState<Errors>({});
    const [message, setMessage] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const form = useRef<HTMLFormElement>(null);

    useEffect(() => {
        form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    }, [errors]);

    const submit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (busy) return;
        const target = event.currentTarget;
        setBusy(true);
        setMessage(null);
        try {
            await onSubmit(new FormData(target));
            setErrors({});
        } catch (error) {
            const known = (error instanceof ApiError ? error.fields : []).filter(({ path }) =>
                target.elements.namedItem(path)
            );
            setErrors(Object.fromEntries(known.map((field) => [field.path, field.message]).reverse()));
            if (!known.length) setMessage((error as Error).message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <form ref={form} onSubmit={submit} noValidate className="form">
            {message && (
                <p className="form-error" role="alert">
                    {message}
                </p>
            )}
            <ErrorsContext value={errors}>{children}</ErrorsContext>
            <div className="form-actions">
                {actions}
                <button className={danger ? 'button button-danger' : 'button'} disabled={busy}>
                    {busy ? 'Un instant…' : submitLabel}
                </button>
            </div>
        </form>
    );
}

interface FieldProps {
    name: string;
    label: string;
    hint?: string;
}
const useField = (name: string, hint?: string) => {
    const id = useId();
    const error = useContext(ErrorsContext)[name];
    const describedBy = error || hint ? `${id}-help` : undefined;
    return { error, control: { id, name, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy } };
};

const Wrapper = ({
    label,
    hint,
    error,
    id,
    children,
}: Omit<FieldProps, 'name'> & { error?: string; id: string; children: React.ReactNode }) => (
    <div className="field">
        <label htmlFor={id}>{label}</label>
        {children}
        {(error || hint) && (
            <p id={`${id}-help`} className={error ? 'field-error' : 'field-hint'}>
                {error ?? hint}
            </p>
        )}
    </div>
);

export function Field({ name, label, hint, ...input }: FieldProps & React.ComponentProps<'input'>) {
    const { error, control } = useField(name, hint);
    return (
        <Wrapper label={label} hint={hint} error={error} id={control.id}>
            <input {...input} {...control} />
        </Wrapper>
    );
}

export function TextArea({ name, label, hint, ...input }: FieldProps & React.ComponentProps<'textarea'>) {
    const { error, control } = useField(name, hint);
    return (
        <Wrapper label={label} hint={hint} error={error} id={control.id}>
            <textarea rows={3} {...input} {...control} />
        </Wrapper>
    );
}

export function Select({ name, label, hint, children, ...input }: FieldProps & React.ComponentProps<'select'>) {
    const { error, control } = useField(name, hint);
    return (
        <Wrapper label={label} hint={hint} error={error} id={control.id}>
            <select {...input} {...control}>
                {children}
            </select>
        </Wrapper>
    );
}

export function PhotoField({ current }: { current?: string | null }) {
    const [preview, setPreview] = useState<string | null>(null);
    useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);
    const { error, control } = useField('image');
    const image = preview ?? current;
    return (
        <Wrapper label="Photo" hint="JPEG, PNG ou WebP, 5 Mo maximum" error={error} id={control.id}>
            <div className="photo-field">
                {image && <img src={image} alt="Aperçu" />}
                <input
                    {...control}
                    aria-describedby={`${control.id}-help`}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) => {
                        const file = event.target.files?.[0];
                        setPreview(file ? URL.createObjectURL(file) : null);
                    }}
                />
            </div>
        </Wrapper>
    );
}

// Un champ photo laissé vide envoie un fichier de 0 octet : on le retire.
export const withoutEmptyPhoto = (data: FormData) => {
    const image = data.get('image');
    if (image instanceof File && image.size === 0) data.delete('image');
    return data;
};
