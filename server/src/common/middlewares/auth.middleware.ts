import { RequestHandler } from 'express';
import { prisma } from '@config/db';
import { forbidden, unauthorized } from '@common/errors/httpException';
import { verifyAccessToken } from '@common/utils/tokens';

export const authenticated: RequestHandler = (req, _res, next) => {
    const [scheme, token] = req.headers.authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) throw unauthorized();
    req.user = { id: verifyAccessToken(token) };
    next();
};

// Le rôle est relu en base : le retirer prend effet tout de suite.
export const adminOnly: RequestHandler = async (req, _res, next) => {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { role: true } });
    if (user?.role !== 'ADMIN') throw forbidden();
    next();
};
