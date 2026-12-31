'use client';

import { useEffect } from 'react';
import { createBackup, isEmpty } from '@/lib/backup';
import { windowsApp } from '@/lib/windows';

// Dans l'app Windows, garde une copie par jour sur le PC, sans rien demander.
export function DailyBackup({ name }: { name: string }) {
    useEffect(() => {
        const pc = windowsApp();
        if (!pc) return;
        let busy = false;
        const save = async () => {
            if (busy) return;
            busy = true;
            try {
                if ((await pc.needsBackup(name)) && !(await isEmpty())) {
                    await pc.saveBackup(name, await (await createBackup()).arrayBuffer());
                }
            } catch (error) {
                // Nouvel essai au prochain passage sur l'app
                console.warn('Copie automatique impossible', error);
            } finally {
                busy = false;
            }
        };
        void save();
        window.addEventListener('focus', save);
        return () => window.removeEventListener('focus', save);
    }, [name]);
    return null;
}
