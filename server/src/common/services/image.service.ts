import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '@config/env';
import { HttpException } from '@common/errors/httpException';

export interface StoredImage {
    url: string;
    publicId: string;
}

export const UPLOAD_DIR = path.resolve(env.UPLOAD_DIR);
const useCloudinary = Boolean(env.CLOUDINARY_CLOUD_NAME);

if (useCloudinary) {
    cloudinary.config({
        cloud_name: env.CLOUDINARY_CLOUD_NAME,
        api_key: env.CLOUDINARY_API_KEY,
        api_secret: env.CLOUDINARY_API_SECRET,
        secure: true,
    });
}

const save = async (buffer: Buffer, folder: string): Promise<StoredImage> => {
    const name = randomUUID();
    if (!useCloudinary) {
        await fs.mkdir(UPLOAD_DIR, { recursive: true });
        await fs.writeFile(path.join(UPLOAD_DIR, `${name}.webp`), buffer);
        return { url: `/api/v1/uploads/${name}.webp`, publicId: `local:${name}` };
    }
    return new Promise((resolve, reject) => {
        cloudinary.uploader
            .upload_stream({ folder: `BricoManager/${folder}`, public_id: name }, (error, result) => {
                if (error || !result)
                    return reject(new HttpException(502, 'La photo n’a pas pu être envoyée. Réessaie.'));
                resolve({ url: result.secure_url, publicId: result.public_id });
            })
            .end(buffer);
    });
};

// Une image orpheline est sans gravité : son échec ne doit pas annuler l'action de l'utilisateur.
const remove = async (publicId: string | null | undefined) => {
    if (!publicId) return;
    try {
        if (publicId.startsWith('local:')) {
            await fs.rm(path.join(UPLOAD_DIR, `${path.basename(publicId.slice(6))}.webp`), { force: true });
        } else if (useCloudinary) {
            await cloudinary.uploader.destroy(publicId);
        }
    } catch (error) {
        console.error('Image non supprimée', publicId, error);
    }
};

// Enregistre la photo, puis exécute l'écriture en base. Si la base refuse, la nouvelle photo est retirée ;
// si elle accepte, c'est l'ancienne qui l'est.
const swap = async <T>(
    file: Express.Multer.File | undefined,
    folder: string,
    previousId: string | null | undefined,
    write: (image?: StoredImage) => Promise<T>
): Promise<T> => {
    if (!file) return write();
    const image = await save(file.buffer, folder);
    try {
        const result = await write(image);
        await remove(previousId);
        return result;
    } catch (error) {
        await remove(image.publicId);
        throw error;
    }
};

export const imageService = { remove, swap };
