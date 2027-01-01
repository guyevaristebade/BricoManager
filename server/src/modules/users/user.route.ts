import { Router } from 'express';
import { createUserLimiter } from '@common/middlewares/rateLimit.middleware';
import { validateBody } from '@common/middlewares/validate.middleware';
import { userController } from './user.controller';
import { updateUserSchema } from './user.dto';

export const userRouter = Router();

userRouter.get('/me', userController.getMe);
userRouter.get('/me/storage', userController.getStorage);
userRouter.patch('/me', createUserLimiter(), validateBody(updateUserSchema), userController.updateMe);
