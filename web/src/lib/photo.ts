import { ApiError } from './api';

const MAX_SIDE = 1600;
const SMALL_ENOUGH = 1_000_000;
const MAX_UPLOAD = 4 * 1024 * 1024;

const shrink = async (file: File): Promise<File> => {
    // createImageBitmap applique la rotation enregistrée par les téléphones
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#fff'; // le JPEG n'a pas de transparence
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
    if (!blob) throw new Error('Conversion impossible');
    return new File([blob], 'photo.jpg', { type: 'image/jpeg' });
};

// Retire un champ photo vide et réduit les grandes photos : l'envoi est plus rapide, et l'hébergeur limite sa taille.
export const preparePhoto = async (data: FormData) => {
    const image = data.get('image');
    if (!(image instanceof File)) return data;
    if (image.size === 0) {
        data.delete('image');
        return data;
    }
    if (image.size <= SMALL_ENOUGH) return data;
    const smaller = await shrink(image).catch(() => image);
    if (smaller.size > MAX_UPLOAD) {
        const message = 'Cette photo est trop lourde ou illisible. Essaie avec un JPEG.';
        throw new ApiError(400, message, [{ path: 'image', message }]);
    }
    data.set('image', smaller);
    return data;
};
