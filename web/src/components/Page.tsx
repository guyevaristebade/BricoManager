'use client';

import { useEffect } from 'react';

interface PageProps {
    title: string;
    summary?: string;
    action?: React.ReactNode;
    children: React.ReactNode;
}

export function Page({ title, summary, action, children }: PageProps) {
    useEffect(() => {
        document.title = `${title}, BricoManager`;
    }, [title]);
    return (
        <>
            <header className="page-header pegboard">
                <div>
                    <h1>{title}</h1>
                    {summary && <p>{summary}</p>}
                </div>
                {action}
            </header>
            <div className="page-body">{children}</div>
        </>
    );
}

// Chargement, panne ou contenu : les trois états d'une liste.
export function Loaded({
    error,
    ready,
    retry,
    children,
}: {
    error: string | null;
    ready: boolean;
    retry: () => void;
    children: React.ReactNode;
}) {
    if (ready) return children;
    if (error)
        return (
            <div className="empty" role="alert">
                <p>{error}</p>
                <button className="button" onClick={retry}>
                    Réessayer
                </button>
            </div>
        );
    return <p className="loading">Chargement…</p>;
}

export const Empty = ({ title, text, action }: { title: string; text: string; action?: React.ReactNode }) => (
    <div className="empty">
        <h2>{title}</h2>
        <p>{text}</p>
        {action}
    </div>
);
