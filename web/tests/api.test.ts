import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, setAccessToken, setSessionLostHandler } from '@/lib/api';

const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const fetchMock = vi.fn<typeof fetch>();
const callsTo = (path: string) => fetchMock.mock.calls.filter(([url]) => url === `/api/v1${path}`).length;

beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    setAccessToken('ancien');
    setSessionLostHandler(() => {});
});

describe('client API', () => {
    it('partage un seul renouvellement entre plusieurs requêtes expirées', async () => {
        fetchMock.mockImplementation(async (url, init) => {
            if (url === '/api/v1/auth/refresh') return reply(200, { data: { accessToken: 'neuf' } });
            const token = (init?.headers as Record<string, string>).Authorization;
            return token === 'Bearer neuf' ? reply(200, { data: url }) : reply(401, { message: 'Session expirée' });
        });
        await expect(Promise.all([api('/tools'), api('/loans')])).resolves.toEqual(['/api/v1/tools', '/api/v1/loans']);
        expect(callsTo('/auth/refresh')).toBe(1);
    });

    it('prévient l’application quand la session est perdue', async () => {
        const lost = vi.fn();
        setSessionLostHandler(lost);
        fetchMock.mockImplementation(async () => reply(401, { message: 'Session expirée' }));
        await expect(api('/tools')).rejects.toMatchObject({ status: 401 });
        expect(lost).toHaveBeenCalledOnce();
    });

    it('garde la session si le serveur est en panne pendant le renouvellement', async () => {
        const lost = vi.fn();
        setSessionLostHandler(lost);
        fetchMock.mockImplementation(async (url) => reply(String(url).endsWith('refresh') ? 503 : 401, {}));
        await expect(api('/tools')).rejects.toBeInstanceOf(ApiError);
        expect(lost).not.toHaveBeenCalled();
    });

    it('explique une coupure réseau et une réponse illisible', async () => {
        fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
        await expect(api('/tools')).rejects.toThrow('Connexion impossible');
        fetchMock.mockResolvedValueOnce(new Response('<html>', { status: 502 }));
        await expect(api('/tools')).rejects.toThrow('Le service ne répond pas');
    });

    it('laisse le navigateur gérer l’en-tête d’un envoi de photo', async () => {
        fetchMock.mockResolvedValueOnce(reply(201, { data: null }));
        await api('/tools', 'POST', new FormData());
        expect(fetchMock.mock.calls[0]![1]!.headers).not.toHaveProperty('Content-Type');
    });
});
