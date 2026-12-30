import { Request } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { env } from '@config/env';

const clientIp = (req: Request) => {
    const header = env.CLIENT_IP_HEADER && req.headers[env.CLIENT_IP_HEADER];
    return ipKeyGenerator((typeof header === 'string' && header) || req.ip || 'inconnue');
};

const base = {
    keyGenerator: clientIp,
    windowMs: 15 * 60 * 1000,
    standardHeaders: 'draft-8' as const,
    legacyHeaders: false,
};
const body = (message: string) => ({ success: false, status: 429, message });

export const createImageLimiter = () =>
    rateLimit({
        ...base,
        limit: env.RATE_LIMIT * 5,
        message: body('Trop de requêtes. Réessaie dans quelques minutes.'),
    });

export const createGlobalLimiter = () =>
    rateLimit({ ...base, limit: env.RATE_LIMIT, message: body('Trop de requêtes. Réessaie dans quelques minutes.') });

// Seuls les échecs comptent : une personne qui se connecte normalement n'est jamais bloquée.
const createFailureLimiter = (keyGenerator?: (req: Request) => string) =>
    rateLimit({
        ...base,
        limit: env.AUTH_RATE_LIMIT,
        skipSuccessfulRequests: true,
        message: body('Trop de tentatives. Réessaie dans 15 minutes.'),
        ...(keyGenerator && { keyGenerator }),
    });

export const createIpLimiter = () => createFailureLimiter();
// L'adresse IP peut être falsifiée (X-Forwarded-For) : on compte aussi les échecs par compte visé.
export const createEmailLimiter = () => createFailureLimiter((req) => `email:${req.body.email}`);
export const createUserLimiter = () => createFailureLimiter((req) => `user:${req.user!.id}`);
