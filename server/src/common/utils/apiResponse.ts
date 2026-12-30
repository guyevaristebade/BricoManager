import { Response } from 'express';

export const sendSuccess = (res: Response, status: number, message: string, data: unknown = null) =>
    res.status(status).json({ success: true, status, message, data, timestamp: new Date().toISOString() });

export const sendError = (
    res: Response,
    status: number,
    message: string,
    errors?: { path: string; message: string }[]
) => res.status(status).json({ success: false, status, message, errors, timestamp: new Date().toISOString() });
