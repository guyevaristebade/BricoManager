import { Request, Response } from 'express';
import { sendSuccess } from '@common/utils/apiResponse';
import { borrowerService, loanService } from './loan.service';

type WithId = Request<{ id: string }>;

export const borrowerController = {
    findAll: async (req: Request, res: Response) => {
        sendSuccess(res, 200, 'Personnes', await borrowerService.findAll(req.user!.id));
    },
    findById: async (req: WithId, res: Response) => {
        sendSuccess(res, 200, 'Personne', await borrowerService.findById(req.params.id, req.user!.id));
    },
    create: async (req: Request, res: Response) => {
        sendSuccess(res, 201, 'Personne ajoutée', await borrowerService.create(req.user!.id, req.body));
    },
    update: async (req: WithId, res: Response) => {
        const borrower = await borrowerService.update(req.params.id, req.user!.id, req.body);
        sendSuccess(res, 200, 'Personne modifiée', borrower);
    },
    delete: async (req: WithId, res: Response) => {
        await borrowerService.delete(req.params.id, req.user!.id);
        sendSuccess(res, 200, 'Personne supprimée');
    },
};

export const loanController = {
    findAll: async (req: Request, res: Response) => {
        sendSuccess(res, 200, 'Prêts', await loanService.findAll(req.user!.id));
    },
    create: async (req: Request, res: Response) => {
        sendSuccess(res, 201, 'Prêt enregistré', await loanService.create(req.user!.id, req.body));
    },
    return: async (req: WithId, res: Response) => {
        sendSuccess(res, 200, 'Retour enregistré', await loanService.return(req.params.id, req.user!.id, req.body));
    },
};
