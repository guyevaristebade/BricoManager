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

    return { data, error, reload };
};
