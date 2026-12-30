'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, refreshSession, setAccessToken, setSessionLostHandler } from './api';
import type { User } from './types';

type Credentials = { email: string; password: string };
interface Session {
    status: 'loading' | 'guest' | 'user' | 'offline';
    user: User | null;
    login: (data: Credentials) => Promise<void>;
    register: (data: Credentials & { name: string }) => Promise<void>;
    logout: () => Promise<void>;
    clear: () => void;
    setUser: (user: User) => void;
    restore: () => Promise<void>;
}

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
    const [status, setStatus] = useState<Session['status']>('loading');
    const [user, setUser] = useState<User | null>(null);

    const clear = useCallback(() => {
        setAccessToken(null);
        setUser(null);
        setStatus('guest');
    }, []);

    const loadUser = useCallback(async () => {
        setUser(await api<User>('/users/me'));
        setStatus('user');
    }, []);

    const restore = useCallback(async () => {
        try {
            if (await refreshSession()) await loadUser();
            else clear();
        } catch {
            setStatus('offline');
        }
    }, [clear, loadUser]);

    useEffect(() => {
        setSessionLostHandler(clear);
        void restore();
    }, [clear, restore]);

    const session = useMemo<Session>(() => {
        const open = (path: string) => async (data: Credentials) => {
            const { accessToken } = await api<{ accessToken: string }>(path, 'POST', data);
            setAccessToken(accessToken);
            await loadUser();
        };
        return {
            status,
            user,
            setUser,
            clear,
            restore,
            login: open('/auth/login'),
            register: open('/auth/register'),
            logout: async () => {
                await api('/auth/logout', 'POST');
                clear();
            },
        };
    }, [status, user, clear, restore, loadUser]);

    return <SessionContext value={session}>{children}</SessionContext>;
}

export const useSession = () => {
    const session = useContext(SessionContext);
    if (!session) throw new Error('useSession doit être utilisé dans SessionProvider');
    return session;
};
