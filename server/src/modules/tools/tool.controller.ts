import { Request, Response } from 'express';
import { sendSuccess } from '@common/utils/apiResponse';
import { toolQuerySchema } from './tool.dto';
import { toolService } from './tool.service';

type WithId = Request<{ id: string }>;

export const toolController = {
    findAll: async (req: Request, res: Response) => {
        sendSuccess(res, 200, 'Outils', await toolService.findAll(req.user!.id, toolQuerySchema.parse(req.query)));
    },
    findById: async (req: WithId, res: Response) => {
        sendSuccess(res, 200, 'Outil', await toolService.findById(req.params.id, req.user!.id));
    },
    create: async (req: Request, res: Response) => {
        sendSuccess(res, 201, 'Outil ajouté', await toolService.create(req.user!.id, req.body, req.file));
    },
    update: async (req: WithId, res: Response) => {
        const updated = await toolService.update(req.params.id, req.user!.id, req.body, req.file);
        sendSuccess(res, 200, 'Outil modifié', updated);
    },
    delete: async (req: WithId, res: Response) => {
        await toolService.delete(req.params.id, req.user!.id);
        sendSuccess(res, 200, 'Outil supprimé');
    },
};
