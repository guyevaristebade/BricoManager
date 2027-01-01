'use client';

import { plural } from '@/lib/format';
import type { StorageUse } from '@/lib/types';
import { useApi } from '@/lib/useApi';
import { Tape } from './Tape';

const WARNING = 80;
const FULL = 95;

const size = (bytes: number) => {
    const mb = bytes / 1024 ** 2;
    const [value, unit] = mb >= 1000 ? [mb / 1024, 'Go'] : [mb, 'Mo'];
    return `${value.toLocaleString('fr-FR', { maximumFractionDigits: unit === 'Go' ? 1 : 0 })} ${unit}`;
};

// Sans réponse du serveur, la jauge disparaît simplement : elle ne doit pas gêner le reste de l'accueil.
export function Storage() {
    const { data } = useApi<StorageUse>('/users/me/storage');
    if (!data?.limitBytes) return null;

    const percent = Math.min(100, Math.ceil((data.usedBytes / data.limitBytes) * 100));
    const fewPhotos = data.maxPhotos - data.photos <= data.maxPhotos * (1 - WARNING / 100);
    const warning =
        percent >= FULL
            ? 'La place est presque épuisée : supprime des photos ou des outils avant d’en ajouter.'
            : percent >= WARNING
              ? 'La place commence à manquer. Pense à supprimer les photos inutiles.'
              : fewPhotos
                ? `Tu approches de la limite de ${data.maxPhotos} photos.`
                : null;

    return (
        <section className="storage">
            <h2>Stockage</h2>
            <Tape value={percent} label="Place utilisée" />
            <p>
                {size(data.usedBytes)} utilisés sur {size(data.limitBytes)}, {plural(data.photos, 'photo')} sur{' '}
                {data.maxPhotos}.
            </p>
            {warning && (
                <p className="late" role="status">
                    {warning}
                </p>
            )}
        </section>
    );
}
