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
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
    RATE_LIMIT: z.coerce.number().int().positive().default(600),
    AUTH_RATE_LIMIT: z.coerce.number().int().positive().default(10),
});

const result = envSchema.safeParse(process.env);
if (!result.success) {
    throw new Error(`Configuration invalide :\n${z.prettifyError(result.error)}`);
}

export const env = result.data;
