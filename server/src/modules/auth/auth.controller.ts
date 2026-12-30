import { CookieOptions, RequestHandler, Response } from 'express';
import { env } from '@config/env';
import { sendSuccess } from '@common/utils/apiResponse';
import { authService, SESSION_DURATION } from './auth.service';

const COOKIE = 'refresh_token';
const cookieOptions: CookieOptions = {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/api/v1/auth',
};

const setCookie = (res: Response, token: string) =>
    res.cookie(COOKIE, token, { ...cookieOptions, maxAge: SESSION_DURATION });

const readCookie = (cookies: Record<string, unknown>) => {
    const value = cookies[COOKIE];
    return typeof value === 'string' ? value : undefined;
};

export const authController: Record<
    'register' | 'login' | 'refresh' | 'logout' | 'changePassword' | 'deleteAccount',
    RequestHandler
> = {
    register: async (req, res) => {
        const { accessToken, refreshToken } = await authService.register(req.body);
        setCookie(res, refreshToken);
        sendSuccess(res, 201, 'Compte créé', { accessToken });
    },

    login: async (req, res) => {
        const { accessToken, refreshToken } = await authService.login(req.body);
        setCookie(res, refreshToken);
        sendSuccess(res, 200, 'Connecté', { accessToken });
    },

    refresh: async (req, res) => {
        const { accessToken, refreshToken } = await authService.refresh(readCookie(req.cookies));
        if (refreshToken) setCookie(res, refreshToken);
        sendSuccess(res, 200, 'Session renouvelée', { accessToken });
    },

    logout: async (req, res) => {
        await authService.logout(readCookie(req.cookies));
        res.clearCookie(COOKIE, cookieOptions);
        sendSuccess(res, 200, 'Déconnecté');
    },

    changePassword: async (req, res) => {
        const { accessToken, refreshToken } = await authService.changePassword(req.user!.id, req.body);
        setCookie(res, refreshToken);
        sendSuccess(res, 200, 'Mot de passe modifié', { accessToken });
    },

    deleteAccount: async (req, res) => {
        await authService.deleteAccount(req.user!.id, req.body.password);
        res.clearCookie(COOKIE, cookieOptions);
        sendSuccess(res, 200, 'Compte supprimé');
    },
};
