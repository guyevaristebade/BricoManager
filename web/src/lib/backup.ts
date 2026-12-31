import { api } from './api';

// Une sauvegarde est un seul fichier compressé : les données, puis chaque photo en base64.
interface Backup {
    images: string[];
    [key: string]: unknown;
}
type BackupFile = Omit<Backup, 'images'> & { images: Record<string, string> };

const AT_ONCE = 4;
const forEach = async <T>(items: T[], action: (item: T) => Promise<void>) => {
    const left = [...items];
    const worker = async () => {
        for (let item = left.shift(); item !== undefined; item = left.shift()) await action(item);
    };
    await Promise.all(Array.from({ length: AT_ONCE }, worker));
};

const toBase64 = async (blob: Blob) => {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let text = '';
    // Par morceaux : fromCharCode refuse un trop grand nombre d'arguments.
    for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(text);
};
const fromBase64 = (text: string) => new Blob([Uint8Array.from(atob(text), (char) => char.charCodeAt(0))]);

const through = (blob: Blob, transform: CompressionStream | DecompressionStream) =>
    new Response(blob.stream().pipeThrough(transform));

export const createBackup = async () => {
    const { images: ids, ...data } = await api<Backup>('/backup');
    const images: Record<string, string> = {};
    await forEach(ids, async (id) => {
        const res = await fetch(`/api/v1/images/${id}`);
        // Photo supprimée entre-temps depuis un autre appareil
        if (res.status === 404) return void (await res.body?.cancel());
        if (!res.ok) throw new Error('Une photo n’a pas pu être copiée. Réessaie dans un instant.');
        images[id] = await toBase64(await res.blob());
    });
    const file: BackupFile = { ...data, images };
    return through(new Blob([JSON.stringify(file)]), new CompressionStream('gzip')).blob();
};

export const isEmpty = async () => (await api<unknown[]>('/locations')).length === 0;

export const restoreBackup = async (blob: Blob) => {
    let file: BackupFile;
    try {
        file = await through(blob, new DecompressionStream('gzip')).json();
        if (file.format !== 'bricomanager') throw new Error('format');
    } catch {
        throw new Error('Ce fichier n’est pas une sauvegarde BricoManager');
    }
    const images: Record<string, string> = {};
    await forEach(Object.entries(file.images), async ([oldId, data]) => {
        const form = new FormData();
        form.append('image', fromBase64(data), 'photo.webp');
        images[oldId] = (await api<{ id: string }>('/backup/images', 'POST', form)).id;
    });
    await api('/backup/restore', 'POST', { ...file, images });
};
