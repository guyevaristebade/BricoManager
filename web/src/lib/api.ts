export interface FieldError {
    path: string;
    message: string;
}

export class ApiError extends Error {
    constructor(
        public readonly status: number,
        message: string,
        public readonly fields: FieldError[] = []
    ) {
        super(message);
    }
}

// Le jeton d'accès reste en mémoire, jamais dans localStorage : un script injecté ne peut pas le relire plus tard.
let accessToken: string | null = null;
let refreshing: Promise<boolean> | null = null;
let onSessionLost = () => {};

export const setAccessToken = (token: string | null) => {
    accessToken = token;
};
export const setSessionLostHandler = (handler: () => void) => {
    onSessionLost = handler;
};

const send = async (path: string, method: string, body?: unknown) => {
    const isForm = body instanceof FormData;
    try {
        return await fetch(`/api/v1${path}`, {
            method,
            headers: {
                ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
                ...(body !== undefined && !isForm && { 'Content-Type': 'application/json' }),
            },
            body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
        });
    } catch {
        throw new ApiError(0, 'Connexion impossible. Vérifie ton réseau puis réessaie.');
    }
};

// Plusieurs requêtes peuvent expirer ensemble : elles partagent un seul renouvellement.
export const refreshSession = () => {
    refreshing ??= (async () => {
        const res = await send('/auth/refresh', 'POST');
        // Lire la réponse même en cas d'échec, sinon la connexion reste ouverte.
        const json = await res.json().catch(() => null);
        if (res.status === 401) return false;
        if (!res.ok || !json) throw new ApiError(res.status, 'Le service ne répond pas. Réessaie dans un instant.');
        accessToken = json.data.accessToken;
        return true;
    })().finally(() => {
        refreshing = null;
    });
    return refreshing;
};

export const api = async <T>(path: string, method = 'GET', body?: unknown): Promise<T> => {
    let res = await send(path, method, body);
    // Sur /auth, un 401 veut dire « mauvais identifiants », sauf quand on est déjà connecté.
    if (res.status === 401 && accessToken) {
        await res.body?.cancel();
        if (await refreshSession()) {
            res = await send(path, method, body);
        } else {
            accessToken = null;
            onSessionLost();
            throw new ApiError(401, 'Ta session a expiré. Reconnecte-toi.');
        }
    }
    const json = await res.json().catch(() => null);
    if (!res.ok) {
        const fallback = 'Le service ne répond pas. Réessaie dans un instant.';
        throw new ApiError(res.status, json?.message ?? fallback, json?.errors ?? []);
    }
    return json.data as T;
};
