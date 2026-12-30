import { Request, Response } from 'express';
import { sendSuccess } from '@common/utils/apiResponse';
import { projectService } from './project.service';

type WithId = Request<{ id: string }>;

export const projectController = {
    findAll: async (req: Request, res: Response) => {
        sendSuccess(res, 200, 'Projets', await projectService.findAll(req.user!.id));
    },
    findById: async (req: WithId, res: Response) => {
        sendSuccess(res, 200, 'Projet', await projectService.findById(req.params.id, req.user!.id));
    },
    create: async (req: Request, res: Response) => {
        sendSuccess(res, 201, 'Projet ajouté', await projectService.create(req.user!.id, req.body, req.file));
    },
    update: async (req: WithId, res: Response) => {
        const updated = await projectService.update(req.params.id, req.user!.id, req.body, req.file);
        sendSuccess(res, 200, 'Projet modifié', updated);
    },
    setTools: async (req: WithId, res: Response) => {
        const project = await projectService.setTools(req.params.id, req.user!.id, req.body.toolIds);
        sendSuccess(res, 200, 'Outils du projet modifiés', project);
    },
    delete: async (req: WithId, res: Response) => {
        await projectService.delete(req.params.id, req.user!.id);
        sendSuccess(res, 200, 'Projet supprimé');
    },
};
