import sharp from 'sharp';
import { prisma } from '@config/db';
import { conflict } from '@common/errors/httpException';

export interface StoredImage {
    url: string;
    publicId: string;
}

// Une photo pèse une centaine de Ko : ce plafond borne la place qu'un seul compte peut prendre.
export const MAX_IMAGES = 500;

export const imageUrl = (id: string) => `/api/v1/images/${id}`;

const save = async (userId: string, data: Buffer, margin = 1): Promise<StoredImage> => {
    if ((await prisma.image.count({ where: { userId } })) >= MAX_IMAGES * margin) {
        throw conflict(`Tu as atteint la limite de ${MAX_IMAGES} photos`);
    }
    const thumbnail = await sharp(data)
        .resize(480, 480, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 75 })
        .toBuffer();
    const { id } = await prisma.image.create({
        data: { userId, data: new Uint8Array(data), thumbnail: new Uint8Array(thumbnail) },
        select: { id: true },
    });
    return { url: imageUrl(id), publicId: id };
};

// Une image orpheline est sans gravité : son échec ne doit pas annuler l'action de l'utilisateur.
const remove = async (userId: string, publicId: string | null | undefined) => {
    if (!publicId) return;
    try {
        await prisma.image.deleteMany({ where: { id: publicId, userId } });
    } catch (error) {
        console.error('Image non supprimée', publicId, error);
    }
};

// Enregistre la photo, puis l'élément qui l'utilise. Si celui-ci est refusé, la nouvelle photo est retirée ;
// s'il est accepté, c'est l'ancienne qui l'est.
const swap = async <T>(
    userId: string,
    file: Express.Multer.File | undefined,
    previousId: string | null | undefined,
    write: (image?: StoredImage) => Promise<T>
): Promise<T> => {
    if (!file) return write();
    const image = await save(userId, file.buffer);
    let result: T;
    try {
        result = await write(image);
    } catch (error) {
        await remove(userId, image.publicId);
        throw error;
    }
    await remove(userId, previousId);
    return result;
};

// Ne lit que la taille demandée.
const find = async (id: string, small: boolean) => {
    if (small) {
        const image = await prisma.image.findUnique({ where: { id }, select: { thumbnail: true } });
        return image?.thumbnail;
    }
    const image = await prisma.image.findUnique({ where: { id }, select: { data: true } });
    return image?.data;
};

export const imageService = { find, remove, save, swap };
