import { Router } from 'express';
import { imageUpload } from '@common/middlewares/upload.middleware';
import { validateBody } from '@common/middlewares/validate.middleware';
import { locationController } from './location.controller';
import { createLocationSchema, updateLocationSchema } from './location.dto';

export const locationRouter = Router();

// L'envoi est lu avant la validation : sans cela, req.body est vide pour un formulaire avec photo.
locationRouter.get('/', locationController.findAll);
locationRouter.get('/:id', locationController.findById);
locationRouter.post('/', imageUpload, validateBody(createLocationSchema), locationController.create);
locationRouter.patch('/:id', imageUpload, validateBody(updateLocationSchema), locationController.update);
locationRouter.delete('/:id', locationController.delete);
