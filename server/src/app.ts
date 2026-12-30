import { createApp } from './createApp';

// Prisma lit ce fichier au démarrage sans le déclarer : cette ligne le signale à Vercel, qui l'ajoute au paquet.
require.resolve('.prisma/client/query_compiler_bg.wasm');

// Export par défaut : Vercel s'en sert directement, sans passer par server.ts.
export default createApp();
