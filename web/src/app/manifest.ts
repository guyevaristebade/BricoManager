import type { MetadataRoute } from 'next';

// Permet d'ajouter l'app à l'écran d'accueil du téléphone, où elle s'ouvre en plein écran.
export default function manifest(): MetadataRoute.Manifest {
    return {
        id: '/app',
        name: 'BricoManager',
        short_name: 'BricoManager',
        description: 'Range tes outils, suis tes projets de bricolage et retrouve ce que tu as prêté.',
        lang: 'fr',
        start_url: '/app',
        display: 'standalone',
        background_color: '#ff6b1a',
        theme_color: '#ff6b1a',
        icons: [
            { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
    };
}
