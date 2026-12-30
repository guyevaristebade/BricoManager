'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useSession } from '@/lib/session';
import { Logo } from './Logo';

export function AuthPage({ title, children }: { title: string; children: React.ReactNode }) {
    const { status } = useSession();
    const router = useRouter();
    useEffect(() => {
        if (status === 'user') router.replace('/app');
    }, [status, router]);
    return (
        <main className="auth pegboard">
            <Logo />
            <div className="auth-card">
                <h1>{title}</h1>
                {children}
            </div>
        </main>
    );
}
