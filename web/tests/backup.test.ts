// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { setAccessToken } from '@/lib/api';
import { createBackup, restoreBackup } from '@/lib/backup';

const photo = Uint8Array.from({ length: 100_000 }, (_, i) => i % 256);
const sent: [string, unknown][] = [];

beforeEach(() => {
    sent.length = 0;
    setAccessToken('jeton');
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
        const reply = (data: unknown) => new Response(JSON.stringify({ data }));
        if (init?.method === 'POST') sent.push([url, init.body]);
        if (url === '/api/v1/backup/images') return reply({ id: 'nouvelle' });
        if (url === '/api/v1/backup/restore') return reply(undefined);
        if (url === '/api/v1/images/perdue') return new Response('{}', { status: 404 });
        if (url === '/api/v1/images/photo') return new Response(photo);
        return reply({ format: 'bricomanager', version: 1, tools: ['Perceuse'], images: ['photo', 'perdue'] });
    });
});
afterEach(() => vi.unstubAllGlobals());

it('fait un seul fichier, puis renvoie chaque photo intacte avant le reste', async () => {
    await restoreBackup(await createBackup());
    expect(sent.map(([url]) => url)).toEqual(['/api/v1/backup/images', '/api/v1/backup/restore']);
    const image = (sent[0]![1] as FormData).get('image') as File;
    expect(new Uint8Array(await image.arrayBuffer())).toEqual(photo);
    expect(JSON.parse(sent[1]![1] as string)).toMatchObject({ tools: ['Perceuse'], images: { photo: 'nouvelle' } });
});

it('refuse un autre fichier avant de toucher aux données', async () => {
    await expect(restoreBackup(new Blob(['bonjour']))).rejects.toThrow('n’est pas une sauvegarde');
    expect(sent).toEqual([]);
});
