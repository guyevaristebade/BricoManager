'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from './api';

export const useApi = <T>(path: string) => {
    const [data, setData] = useState<T | null>(null);
    const [error, setError] = useState<string | null>(null);

    const reload = useCallback(async () => {
        try {
            setData(await api<T>(path));
            setError(null);
        } catch (e) {
            setError((e as Error).message);
        }
    }, [path]);

    useEffect(() => {
        let active = true;
        api<T>(path)
            .then((value) => active && (setData(value), setError(null)))
            .catch((e: Error) => active && setError(e.message));
        return () => {
            active = false;
        };
    }, [path]);

    // En revenant sur l'app, on retrouve ce qui a été ajouté depuis l'autre appareil.
    useEffect(() => {
        let last = Date.now();
        let active = true;
        const refresh = () => {
            if (document.visibilityState !== 'visible' || Date.now() - last < 3000) return;
            last = Date.now();
            // Sans réseau, on garde ce qui est déjà affiché.
            api<T>(path).then(
                (value) => active && setData(value),
                () => {}
            );
        };
        window.addEventListener('focus', refresh);
        document.addEventListener('visibilitychange', refresh);
        return () => {
            active = false;
            window.removeEventListener('focus', refresh);
            document.removeEventListener('visibilitychange', refresh);
        };
    }, [path]);

    return { data, error, reload };
};
