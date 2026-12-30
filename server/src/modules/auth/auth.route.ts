import { Router } from 'express';
import { authenticated } from '@common/middlewares/auth.middleware';
import { createEmailLimiter, createIpLimiter, createUserLimiter } from '@common/middlewares/rateLimit.middleware';
import { validateBody } from '@common/middlewares/validate.middleware';
import { authController } from './auth.controller';
import { changePasswordSchema, deleteAccountSchema, loginSchema, registerSchema } from './auth.dto';

export const createAuthRouter = () => {
    const router = Router();
    const ipLimiter = createIpLimiter();
    const userLimiter = createUserLimiter();

    router.post('/register', ipLimiter, validateBody(registerSchema), authController.register);
    router.post('/login', ipLimiter, validateBody(loginSchema), createEmailLimiter(), authController.login);
    // POST et non GET : ces routes modifient la session
    router.post('/refresh', authController.refresh);
    router.post('/logout', authController.logout);
    router.put(
        '/password',
        authenticated,
        userLimiter,
        validateBody(changePasswordSchema),
        authController.changePassword
    );
    router.delete(
        '/account',
        authenticated,
        userLimiter,
        validateBody(deleteAccountSchema),
        authController.deleteAccount
    );
    return router;
};
