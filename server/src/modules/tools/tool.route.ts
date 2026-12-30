import { Router } from 'express';
import { imageUpload } from '@common/middlewares/upload.middleware';
import { validateBody } from '@common/middlewares/validate.middleware';
import { toolController } from './tool.controller';
import { createToolSchema, updateToolSchema } from './tool.dto';

export const toolRouter = Router();

// L'envoi est lu avant la validation : sans cela, req.body est vide pour un formulaire avec photo.
toolRouter.get('/', toolController.findAll);
toolRouter.get('/:id', toolController.findById);
toolRouter.post('/', imageUpload, validateBody(createToolSchema), toolController.create);
toolRouter.patch('/:id', imageUpload, validateBody(updateToolSchema), toolController.update);
toolRouter.delete('/:id', toolController.delete);
