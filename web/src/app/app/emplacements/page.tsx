'use client';

import { useState } from 'react';
import { Confirm, Dialog } from '@/components/Dialog';
import { Field, Form, PhotoField } from '@/components/Form';
import { Empty, Loaded, Page } from '@/components/Page';
import { useToast } from '@/components/Toast';
import { api } from '@/lib/api';
import { plural, thumbnail } from '@/lib/format';
import type { Location } from '@/lib/types';
import { preparePhoto } from '@/lib/photo';
import { useApi } from '@/lib/useApi';

type Modal = { kind: 'form'; location?: Location } | { kind: 'delete'; location: Location } | null;

export default function LocationsPage() {
    const locations = useApi<Location[]>('/locations');
    const [modal, setModal] = useState<Modal>(null);
    const toast = useToast();
    const close = () => setModal(null);
    const done = async (message: string) => {
        close();
        toast(message);
        await locations.reload();
    };

    return (
        <Page
            title="Lieux"
            summary={locations.data?.length ? plural(locations.data.length, 'lieu', 'lieux') : undefined}
            action={
                <button className="button button-ink" onClick={() => setModal({ kind: 'form' })}>
                    Ajouter un lieu
                </button>
            }
        >
            <Loaded error={locations.error} ready={Boolean(locations.data)} retry={locations.reload}>
                {locations.data?.length ? (
                    <ul className="place-list">
                        {locations.data.map((location) => (
                            <li key={location.id}>
                                {location.locationImgUrl && <img src={thumbnail(location.locationImgUrl)} alt="" />}
                                <div>
                                    <h2>{location.locationName}</h2>
                                    <p>{location._count.tools ? plural(location._count.tools, 'outil') : 'Vide'}</p>
                                </div>
                                <div className="row-actions">
                                    <button
                                        className="button-plain"
                                        onClick={() => setModal({ kind: 'form', location })}
                                    >
                                        Modifier<span className="sr-only"> {location.locationName}</span>
                                    </button>
                                    <button
                                        className="button-plain"
                                        onClick={() => setModal({ kind: 'delete', location })}
                                    >
                                        Supprimer<span className="sr-only"> {location.locationName}</span>
                                    </button>
                                </div>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <Empty
                        title="Aucun lieu pour l’instant"
                        text="Garage, cave, coffre de la voiture : note où tu ranges tes outils."
                    />
                )}
            </Loaded>

            {modal?.kind === 'form' && (
                <Dialog title={modal.location ? 'Modifier le lieu' : 'Ajouter un lieu'} onClose={close}>
                    <Form
                        submitLabel={modal.location ? 'Enregistrer' : 'Ajouter le lieu'}
                        onSubmit={async (data) => {
                            const { location } = modal;
                            await api(
                                location ? `/locations/${location.id}` : '/locations',
                                location ? 'PATCH' : 'POST',
                                await preparePhoto(data)
                            );
                            await done(location ? 'Lieu modifié' : 'Lieu ajouté');
                        }}
                    >
                        <Field
                            name="locationName"
                            label="Nom"
                            defaultValue={modal.location?.locationName}
                            maxLength={60}
                        />
                        <PhotoField current={modal.location?.locationImgUrl} />
                    </Form>
                </Dialog>
            )}
            {modal?.kind === 'delete' && (
                <Confirm
                    title={`Supprimer « ${modal.location.locationName} » ?`}
                    text="Le lieu et sa photo seront effacés définitivement."
                    action="Supprimer le lieu"
                    onClose={close}
                    onConfirm={async () => {
                        await api(`/locations/${modal.location.id}`, 'DELETE');
                        await done('Lieu supprimé');
                    }}
                />
            )}
        </Page>
    );
}
