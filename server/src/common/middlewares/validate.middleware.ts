import { RequestHandler } from 'express';
import { ZodType } from 'zod';

// Remplace req.body par le résultat de Zod : valeurs converties, champs inconnus retirés.
export const validateBody =
    (schema: ZodType): RequestHandler =>
    (req, _res, next) => {
        req.body = schema.parse(req.body ?? {});
        next();
    };
