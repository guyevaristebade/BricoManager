'use client';

import { useState, useSyncExternalStore } from 'react';
import { createBackup, restoreBackup } from '@/lib/backup';
import { windowsApp } from '@/lib/windows';
import { Confirm } from './Dialog';
import { Form } from './Form';
import { useToast } from './Toast';

const never = () => () => {};

export function BackupSection() {
    const [file, setFile] = useState<File | null>(null);
    const toast = useToast();
    const pc = useSyncExternalStore(never, windowsApp, () => undefined);

    return (
        <section>
            <h2>Sauvegarde</h2>
            <p>
                Tes outils sont enregistrés en ligne : tu les retrouves sur ton téléphone et sur ton ordinateur. Tu peux aussi
                en garder une copie, photos comprises.
            </p>
            {pc && (
                <p>
                    Une copie est gardée chaque jour sur cet ordinateur.{' '}
                    <button className="button-plain" onClick={() => void pc.openBackups()}>
                        Voir les copies
                    </button>
                </p>
            )}
            <Form
                submitLabel="Télécharger une copie"
                onSubmit={async () => {
                    const url = URL.createObjectURL(await createBackup());
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = `BricoManager ${new Date().toLocaleDateString('sv')}.bricomanager`;
                    link.click();
                    setTimeout(() => URL.revokeObjectURL(url), 60_000);
                }}
                actions={
                    <label className="button button-ink file-button">
                        Récupérer une copie
                        <input
                            type="file"
                            accept=".bricomanager"
                            className="sr-only"
                            onChange={(event) => {
                                setFile(event.target.files?.[0] ?? null);
                                event.target.value = '';
                            }}
                        />
                    </label>
                }
            />
            {file && (
                <Confirm
                    title="Remplacer tout ton atelier ?"
                    text={`Tes outils, prêts et projets actuels seront remplacés par ceux de « ${file.name} », sur tous tes appareils.`}
                    action="Remplacer"
                    onClose={() => setFile(null)}
                    onConfirm={async () => {
                        await restoreBackup(file);
                        setFile(null);
                        toast('Copie récupérée');
                    }}
                />
            )}
        </section>
    );
}
