import { Request, Response } from 'express';
import { sendSuccess } from '@common/utils/apiResponse';
import { categoryService } from './category.service';

type WithId = Request<{ id: string }>;

export const categoryController = {
    findAll: async (_req: Request, res: Response) => {
        sendSuccess(res, 200, 'Catégories', await categoryService.findAll());
    },
    findById: async (req: WithId, res: Response) => {
        sendSuccess(res, 200, 'Catégorie', await categoryService.findById(req.params.id));
    },
    create: async (req: Request, res: Response) => {
        sendSuccess(res, 201, 'Catégorie créée', await categoryService.create(req.body));
    },
    update: async (req: WithId, res: Response) => {
        sendSuccess(res, 200, 'Catégorie modifiée', await categoryService.update(req.params.id, req.body));
    },
    delete: async (req: WithId, res: Response) => {
        await categoryService.delete(req.params.id);
        sendSuccess(res, 200, 'Catégorie supprimée');
    },
};
