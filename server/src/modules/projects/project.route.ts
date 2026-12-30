import { Router } from 'express';
import { imageUpload } from '@common/middlewares/upload.middleware';
import { validateBody } from '@common/middlewares/validate.middleware';
import { projectController } from './project.controller';
import { createProjectSchema, projectToolsSchema, updateProjectSchema } from './project.dto';

export const projectRouter = Router();

// L'envoi est lu avant la validation : sans cela, req.body est vide pour un formulaire avec photo.
projectRouter.get('/', projectController.findAll);
projectRouter.get('/:id', projectController.findById);
projectRouter.post('/', imageUpload, validateBody(createProjectSchema), projectController.create);
projectRouter.patch('/:id', imageUpload, validateBody(updateProjectSchema), projectController.update);
projectRouter.put('/:id/tools', validateBody(projectToolsSchema), projectController.setTools);
projectRouter.delete('/:id', projectController.delete);
