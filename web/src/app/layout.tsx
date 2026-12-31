import type { Metadata, Viewport } from 'next';
import { connection } from 'next/server';
import '@fontsource-variable/bricolage-grotesque/standard.css';
import './globals.css';
import { SessionProvider } from '@/lib/session';
import { ToastProvider } from '@/components/Toast';

export const metadata: Metadata = {
    title: { default: 'BricoManager : chaque outil a sa place', template: '%s, BricoManager' },
    description: 'Range tes outils, suis tes projets de bricolage et retrouve ce que tu as prêté.',
    appleWebApp: { capable: true, title: 'BricoManager' },
};
export const viewport: Viewport = { themeColor: '#ff6b1a' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
    // Rendu à chaque requête : la politique de sécurité utilise un jeton différent à chaque fois.
    await connection();
    return (
        <html lang="fr">
            <body>
                <SessionProvider>
                    <ToastProvider>{children}</ToastProvider>
                </SessionProvider>
            </body>
        </html>
    );
}
