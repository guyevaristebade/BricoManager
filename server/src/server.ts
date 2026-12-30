import { createApp } from './app';
import { prisma } from '@config/db';
import { env } from '@config/env';

const server = createApp().listen(env.PORT, () => {
    console.log(`API BricoManager : http://localhost:${env.PORT}/api/v1`);
});

// Plus long que chez le proxy : sinon l'API ferme une connexion que le site est en train de réutiliser.
server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;

// Laisse les requêtes en cours se terminer avant de s'arrêter.
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.on(signal, () => {
        server.closeIdleConnections();
        server.close(async () => {
            await prisma.$disconnect();
            process.exit(0);
        });
    });
}
