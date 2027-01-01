import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ quiet: true });

// Une configuration invalide arrête le serveur au démarrage plutôt qu'à la première requête.
export const envSchema = z.object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(3001),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL est obligatoire'),
    ACCESS_TOKEN_SECRET: z.string().min(32, 'ACCESS_TOKEN_SECRET doit faire au moins 32 caractères'),
    CORS_ORIGIN: z
        .string()
        .default('http://localhost:3000')
        .transform((value) =>
            value
                .split(',')
                .map((origin) => origin.trim())
                .filter(Boolean)
        ),
    // Adresse d'écoute ; 127.0.0.1 rend l'API inaccessible de l'extérieur
    HOST: z.string().min(1).optional(),
    // Comptes admis, séparés par des virgules. Vide : inscription ouverte à tous.
    ALLOWED_EMAILS: z
        .string()
        .default('')
        .transform((value) =>
            value
                .split(',')
                .map((email) => email.trim().toLowerCase())
                .filter(Boolean)
        ),
    // Nombre maximum de comptes. Une fois atteint, l'inscription est fermée. Absent : pas de limite.
    MAX_ACCOUNTS: z.coerce.number().int().positive().optional(),
    // Place offerte par l'hébergeur de la base, pour la jauge de l'accueil. Absent : pas de jauge.
    STORAGE_LIMIT_MB: z.coerce.number().int().positive().optional(),
    // En-tête où l'hébergeur écrit l'adresse IP du visiteur, si ce n'est pas X-Forwarded-For
    CLIENT_IP_HEADER: z.string().toLowerCase().min(1).optional(),
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
    RATE_LIMIT: z.coerce.number().int().positive().default(600),
    AUTH_RATE_LIMIT: z.coerce.number().int().positive().default(10),
});

const result = envSchema.safeParse(process.env);
if (!result.success) {
    throw new Error(`Configuration invalide :\n${z.prettifyError(result.error)}`);
}

export const env = result.data;
