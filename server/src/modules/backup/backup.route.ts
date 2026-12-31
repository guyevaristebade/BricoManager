import express, { Request, Response, Router } from 'express';
import { imageUpload } from '@common/middlewares/upload.middleware';
import { sendSuccess } from '@common/utils/apiResponse';
import { restoreSchema } from './backup.dto';
import { backupService } from './backup.service';

export const backupRouter = Router();

backupRouter.get('/', async (req, res) => {
    sendSuccess(res, 200, 'Sauvegarde', await backupService.create(req.user!.id));
});
// Restaurer : d'abord chaque photo, puis le reste d'un coup.
backupRouter.post('/images', imageUpload, async (req: Request, res: Response) => {
    const { publicId } = await backupService.addImage(req.user!.id, req.file);
    sendSuccess(res, 201, 'Photo ajoutée', { id: publicId });
});
backupRouter.post('/restore', express.json({ limit: '4mb' }), async (req, res) => {
    await backupService.restore(req.user!.id, restoreSchema.parse(req.body ?? {}));
    sendSuccess(res, 200, 'Sauvegarde récupérée');
});
