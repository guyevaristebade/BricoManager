import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { attachDatabasePool } from '@vercel/functions';
import { Pool } from 'pg';
import { env } from '@config/env';

const pool = new Pool({
    connectionString: env.DATABASE_URL,
    // Peu de connexions par copie de l'API : une base gratuite en accepte un nombre limité.
    max: 5,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
});
// Une base en veille coupe les connexions inactives : sans cette ligne, l'erreur arrêterait l'API.
pool.on('error', (error) => console.error('Connexion à la base perdue', error.message));
// Sur Vercel, ferme les connexions inactives avant que la copie de l'API soit mise en pause. Sans effet ailleurs.
attachDatabasePool(pool);

export const prisma = new PrismaClient({
    // `disposeExternalPool` : $disconnect ferme aussi le groupe de connexions.
    adapter: new PrismaPg(pool, { disposeExternalPool: true }),
});
