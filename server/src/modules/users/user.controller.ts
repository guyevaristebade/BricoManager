import { Request, Response } from 'express';
import { sendSuccess } from '@common/utils/apiResponse';
import { userService } from './user.service';

export const userController = {
    getMe: async (req: Request, res: Response) => {
        sendSuccess(res, 200, 'Profil', await userService.getMe(req.user!.id));
    },
    getStorage: async (req: Request, res: Response) => {
        sendSuccess(res, 200, 'Stockage', await userService.storage(req.user!.id));
    },
    updateMe: async (req: Request, res: Response) => {
        sendSuccess(res, 200, 'Profil modifié', await userService.updateMe(req.user!.id, req.body));
    },
};
