'use client';

import Link from 'next/link';
import { useSession } from '@/lib/session';

export function HomeLink() {
    const { status } = useSession();
    return status === 'user' ? (
        <Link className="button button-ink" href="/app">
            Ouvrir mon atelier
        </Link>
    ) : (
        <Link className="button button-outline" href="/connexion">
            Se connecter
        </Link>
    );
}
