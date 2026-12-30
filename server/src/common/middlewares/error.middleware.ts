import { randomUUID } from 'node:crypto';
import { ErrorRequestHandler } from 'express';
import { Prisma } from '@prisma/client';
import jwt from 'jsonwebtoken';
import { MulterError } from 'multer';
import { ZodError } from 'zod';
import { HttpException } from '@common/errors/httpException';
import { sendError } from '@common/utils/apiResponse';

const PRISMA_ERRORS: Record<string, [number, string]> = {
    P2002: [409, 'Ce nom est déjà utilisé'],
    P2003: [409, 'Cet élément est lié à d’autres données'],
    P2025: [404, 'Élément introuvable'],
};

export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
    if (res.headersSent) return next(err);

    if (err instanceof ZodError) {
        const errors = err.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }));
        return void sendError(res, 400, errors[0]?.message ?? 'Données invalides', errors);
    }
    if (err instanceof HttpException) return void sendError(res, err.status, err.message);
    if (err instanceof jwt.JsonWebTokenError) return void sendError(res, 401, 'Session expirée');
    if (err instanceof MulterError) {
        const message = err.code === 'LIMIT_FILE_SIZE' ? 'La photo dépasse 4 Mo' : 'Envoi de fichier invalide';
        return void sendError(res, 400, message);
    }
    if (err instanceof Prisma.PrismaClientKnownRequestError && PRISMA_ERRORS[err.code]) {
        return void sendError(res, ...PRISMA_ERRORS[err.code]!);
    }
    // JSON mal formé, corps trop volumineux…
    if (typeof err?.status === 'number' && err.status >= 400 && err.status < 500) {
        return void sendError(res, err.status, 'Requête invalide');
    }

    // Le détail reste dans les logs du serveur ; l'identifiant renvoyé permet de l'y retrouver.
    const errorId = randomUUID();
    console.error(`[${errorId}] ${req.method} ${req.path}`, err);
    sendError(res, 500, `Une erreur est survenue de notre côté. Réessaie dans un instant. (${errorId.slice(0, 8)})`);
};
