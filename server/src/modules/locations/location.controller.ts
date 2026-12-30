import { Request, Response } from 'express';
import { sendSuccess } from '@common/utils/apiResponse';
import { locationService } from './location.service';

type WithId = Request<{ id: string }>;

export const locationController = {
    findAll: async (req: Request, res: Response) => {
        sendSuccess(res, 200, 'Emplacements', await locationService.findAll(req.user!.id));
    },
    findById: async (req: WithId, res: Response) => {
        sendSuccess(res, 200, 'Emplacement', await locationService.findWithTools(req.params.id, req.user!.id));
    },
    create: async (req: Request, res: Response) => {
        sendSuccess(res, 201, 'Emplacement ajouté', await locationService.create(req.user!.id, req.body, req.file));
    },
    update: async (req: WithId, res: Response) => {
        const updated = await locationService.update(req.params.id, req.user!.id, req.body, req.file);
        sendSuccess(res, 200, 'Emplacement modifié', updated);
    },
    delete: async (req: WithId, res: Response) => {
        await locationService.delete(req.params.id, req.user!.id);
        sendSuccess(res, 200, 'Emplacement supprimé');
    },
};
