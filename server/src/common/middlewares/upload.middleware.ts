import multer from 'multer';
import sharp from 'sharp';
import { RequestHandler } from 'express';
import { badRequest } from '@common/errors/httpException';

const FORMATS = ['jpeg', 'png', 'webp'];

const parse = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 30, fieldSize: 20 * 1024 },
}).single('image');

// Le type annoncé par le navigateur ne prouve rien : on décode l'image et on la réécrit en WebP.
// Cela retire aussi les métadonnées, dont la position GPS des photos de téléphone.
const reencode: RequestHandler = async (req, _res, next) => {
    if (!req.file) return next();
    try {
        const image = sharp(req.file.buffer, { limitInputPixels: 50_000_000 });
        const { format } = await image.metadata();
        if (!format || !FORMATS.includes(format)) throw new Error('format');
        req.file.buffer = await image
            .rotate()
            .resize(1200, 1200, { fit: 'inside', withoutEnlargement: true })
            .webp({ quality: 82 })
            .toBuffer();
    } catch {
        throw badRequest('La photo doit être une image JPEG, PNG ou WebP valide');
    }
    next();
};

export const imageUpload: RequestHandler[] = [parse, reencode];
