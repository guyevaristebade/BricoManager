import { createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '@config/env';

const ISSUER = 'bricomanager';

export const signAccessToken = (userId: string) =>
    jwt.sign({}, env.ACCESS_TOKEN_SECRET, { subject: userId, issuer: ISSUER, algorithm: 'HS256', expiresIn: '15m' });

export const verifyAccessToken = (token: string): string => {
    const payload = jwt.verify(token, env.ACCESS_TOKEN_SECRET, { issuer: ISSUER, algorithms: ['HS256'] });
    if (typeof payload === 'string' || !payload.sub) throw new jwt.JsonWebTokenError('Jeton invalide');
    return payload.sub;
};

// Le jeton est aléatoire et long : SHA-256 suffit pour ne jamais le stocker en clair.
export const createRefreshToken = () => randomBytes(32).toString('base64url');
export const hashRefreshToken = (token: string) => createHash('sha256').update(token).digest('hex');
