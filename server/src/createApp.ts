import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from '@config/env';
import { prisma } from '@config/db';
import { authenticated } from '@common/middlewares/auth.middleware';
import { errorHandler } from '@common/middlewares/error.middleware';
import { createGlobalLimiter, createImageLimiter } from '@common/middlewares/rateLimit.middleware';
import { sendError, sendSuccess } from '@common/utils/apiResponse';
import { createAuthRouter } from '@modules/auth/auth.route';
import { backupRouter } from '@modules/backup/backup.route';
import { categoryRouter } from '@modules/categories/category.route';
import { imageRouter } from '@modules/images/image.route';
import { borrowerRouter, loanRouter } from '@modules/loans/loan.route';
import { locationRouter } from '@modules/locations/location.route';
import { projectRouter } from '@modules/projects/project.route';
import { toolRouter } from '@modules/tools/tool.route';
import { userRouter } from '@modules/users/user.route';

export const createApp = () => {
    const app = express();
    app.set('trust proxy', env.TRUST_PROXY);

    app.use(helmet());
    app.use(cors({ origin: env.CORS_ORIGIN, methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'], credentials: true }));

    const api = express.Router();
    api.get('/health', async (_req, res) => {
        await prisma.$queryRaw`SELECT 1`;
        sendSuccess(res, 200, 'OK');
    });

    // Compteur à part : une page pleine de photos ne doit pas bloquer le reste.
    api.use('/images', createImageLimiter(), imageRouter);

    api.use((_req, res, next) => {
        res.set('Cache-Control', 'no-store');
        next();
    });
    // Compteur à part aussi : récupérer une sauvegarde renvoie chaque photo.
    api.use('/backup', createImageLimiter(), authenticated, backupRouter);

    api.use(createGlobalLimiter());
    api.use(express.json({ limit: '100kb' }));
    api.use('/auth', cookieParser(), createAuthRouter());

    // Tout ce qui suit demande d'être connecté.
    api.use(authenticated);
    api.use('/users', userRouter);
    api.use('/tools', toolRouter);
    api.use('/categories', categoryRouter);
    api.use('/locations', locationRouter);
    api.use('/projects', projectRouter);
    api.use('/borrowers', borrowerRouter);
    api.use('/loans', loanRouter);

    app.use('/api/v1', api);
    app.use((_req, res) => void sendError(res, 404, 'Cette adresse n’existe pas'));
    app.use(errorHandler);
    return app;
};
