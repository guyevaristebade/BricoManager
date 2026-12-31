'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { DailyBackup } from '@/components/DailyBackup';
import { Logo } from '@/components/Logo';
import { useSession } from '@/lib/session';

const icons = {
    home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z',
    tools: 'M4 4h11v5H4zM15 5q5 0 5 5-2-2-5-2zM8 9h3v11H8z',
    loans: 'M4 8h12l-4-4M20 16H8l4 4',
    projects: 'M3 8h18v8H3zM7 8v3M11 8v5M15 8v3M19 8v5',
    places: 'M12 21s7-6.5 7-11.5a7 7 0 0 0-14 0C5 14.500 12 21 12 21zM12 7v5M9.500 9.500h5',
    account: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-5 4-7 8-7s8 2 8 7',
};
const links: [string, string, keyof typeof icons][] = [
    ['/app', 'Accueil', 'home'],
    ['/app/outils', 'Outils', 'tools'],
    ['/app/prets', 'Prêts', 'loans'],
    ['/app/projets', 'Projets', 'projects'],
    ['/app/emplacements', 'Lieux', 'places'],
    ['/app/compte', 'Compte', 'account'],
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
    const { status, user, restore } = useSession();
    const router = useRouter();
    const pathname = usePathname();

    useEffect(() => {
        if (status === 'guest') router.replace('/connexion');
    }, [status, router]);

    if (status === 'offline')
        return (
            <main className="empty">
                <h1>L’atelier ne répond pas</h1>
                <p>Vérifie ta connexion, puis réessaie.</p>
                <button className="button" onClick={restore}>
                    Réessayer
                </button>
            </main>
        );
    if (status !== 'user' || !user) return <p className="loading">Ouverture de l’atelier…</p>;

    return (
        <div className="shell">
            <DailyBackup name={user.name} />
            <nav className="nav" aria-label="Navigation principale">
                <Logo href="/app" />
                <ul>
                    {links.map(([href, label, icon]) => (
                        <li key={href}>
                            <Link href={href} aria-current={pathname === href ? 'page' : undefined}>
                                <svg viewBox="0 0 24 24" aria-hidden>
                                    <path d={icons[icon]} />
                                </svg>
                                {label}
                            </Link>
                        </li>
                    ))}
                </ul>
            </nav>
            <main>{children}</main>
        </div>
    );
}
