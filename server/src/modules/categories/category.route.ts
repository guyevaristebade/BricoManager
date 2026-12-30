import { Router } from 'express';
import { adminOnly } from '@common/middlewares/auth.middleware';
import { validateBody } from '@common/middlewares/validate.middleware';
import { categoryController } from './category.controller';
import { categorySchema } from './category.dto';

export const categoryRouter = Router();

categoryRouter.get('/', categoryController.findAll);
categoryRouter.get('/:id', categoryController.findById);
categoryRouter.post('/', adminOnly, validateBody(categorySchema), categoryController.create);
categoryRouter.put('/:id', adminOnly, validateBody(categorySchema), categoryController.update);
categoryRouter.delete('/:id', adminOnly, categoryController.delete);
