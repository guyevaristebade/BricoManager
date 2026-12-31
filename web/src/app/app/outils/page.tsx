'use client';

import Link from 'next/link';
import { useDeferredValue, useState } from 'react';
import { Confirm, Dialog } from '@/components/Dialog';
import { Field, Form, PhotoField, Select, TextArea } from '@/components/Form';
import { Empty, Loaded, Page } from '@/components/Page';
import { useToast } from '@/components/Toast';
import { ToolTile } from '@/components/ToolTile';
import { api } from '@/lib/api';
import { dueLabel, fullName, formatPrice, plural, toolStatusLabel } from '@/lib/format';
import type { Category, Location, Tool, ToolStatus } from '@/lib/types';
import { preparePhoto } from '@/lib/photo';
import { useApi } from '@/lib/useApi';

type Modal = { kind: 'new' } | { kind: 'view' | 'edit' | 'delete'; tool: Tool } | null;

export default function ToolsPage() {
    const [search, setSearch] = useState('');
    const [status, setStatus] = useState<ToolStatus | ''>('');
    const [locationId, setLocationId] = useState('');
    const filters = Object.entries({ search, status, locationId }).filter(([, value]) => value);
    const query = useDeferredValue(new URLSearchParams(filters).toString());
    const tools = useApi<Tool[]>(`/tools?${query}`);
    const locations = useApi<Location[]>('/locations');
    const categories = useApi<Category[]>('/categories');
    const [modal, setModal] = useState<Modal>(null);
    const toast = useToast();

    const close = () => setModal(null);
    const done = async (message: string) => {
        close();
        toast(message);
        await tools.reload();
    };
    const filtered = Boolean(search || status || locationId);
    const noPlace = locations.data?.length === 0;
    const add = noPlace ? (
        <Link className="button button-ink" href="/app/emplacements">
            Créer un lieu d’abord
        </Link>
    ) : (
        <button className="button button-ink" onClick={() => setModal({ kind: 'new' })}>
            Ajouter un outil
        </button>
    );

    return (
        <Page
            title="Outils"
            summary={tools.data && (tools.data.length || filtered) ? plural(tools.data.length, 'outil') : undefined}
            action={add}
        >
            <div className="filters">
                <input
                    type="search"
                    aria-label="Chercher un outil"
                    placeholder="Chercher un outil"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                />
                <select
                    aria-label="Filtrer par état"
                    value={status}
                    onChange={(event) => setStatus(event.target.value as ToolStatus | '')}
                >
                    <option value="">Tous les états</option>
                    {Object.entries(toolStatusLabel).map(([value, label]) => (
                        <option key={value} value={value}>
                            {label}
                        </option>
                    ))}
                </select>
                <select
                    aria-label="Filtrer par lieu"
                    value={locationId}
                    onChange={(event) => setLocationId(event.target.value)}
                >
                    <option value="">Tous les lieux</option>
                    {locations.data?.map((location) => (
                        <option key={location.id} value={location.id}>
                            {location.locationName}
                        </option>
                    ))}
                </select>
            </div>

            <Loaded error={tools.error} ready={Boolean(tools.data)} retry={tools.reload}>
                {tools.data?.length ? (
                    <ul className="tool-grid">
                        {tools.data.map((tool) => (
                            <ToolTile key={tool.id} tool={tool} onOpen={() => setModal({ kind: 'view', tool })} />
                        ))}
                    </ul>
                ) : filtered ? (
                    <Empty title="Aucun outil trouvé" text="Essaie un autre mot ou retire un filtre." />
                ) : (
                    <Empty
                        title="Ton mur est vide"
                        text={
                            noPlace
                                ? 'Crée un lieu de rangement, comme « Garage », puis ajoute tes outils.'
                                : 'Ajoute un premier outil : un nom et un lieu suffisent.'
                        }
                    />
                )}
            </Loaded>

            {modal?.kind === 'view' && (
                <Dialog title={modal.tool.toolName} onClose={close}>
                    <ToolDetails tool={modal.tool} />
                    <div className="form-actions">
                        <button className="button-plain" onClick={() => setModal({ kind: 'delete', tool: modal.tool })}>
                            Supprimer
                        </button>
                        <button className="button" onClick={() => setModal({ kind: 'edit', tool: modal.tool })}>
                            Modifier
                        </button>
                    </div>
                </Dialog>
            )}
            {(modal?.kind === 'new' || modal?.kind === 'edit') && (
                <Dialog title={modal.kind === 'new' ? 'Ajouter un outil' : 'Modifier l’outil'} onClose={close}>
                    {/* Le lieu proposé dépend de la liste : le formulaire attend qu'elle soit arrivée. */}
                    <Loaded
                        error={locations.error ?? categories.error}
                        ready={Boolean(locations.data && categories.data)}
                        retry={() => void Promise.all([locations.reload(), categories.reload()])}
                    >
                        <ToolForm
                            tool={modal.kind === 'edit' ? modal.tool : undefined}
                            locations={locations.data ?? []}
                            categories={categories.data ?? []}
                            onDone={done}
                        />
                    </Loaded>
                </Dialog>
            )}
            {modal?.kind === 'delete' && (
                <Confirm
                    title={`Supprimer « ${modal.tool.toolName} » ?`}
                    text="L’outil, sa photo et son historique de prêts seront effacés définitivement."
                    action="Supprimer l’outil"
                    onClose={close}
                    onConfirm={async () => {
                        await api(`/tools/${modal.tool.id}`, 'DELETE');
                        await done('Outil supprimé');
                    }}
                />
            )}
        </Page>
    );
}

const ToolDetails = ({ tool }: { tool: Tool }) => (
    <div className="details">
        {tool.toolImageUrl && <img src={tool.toolImageUrl} alt={tool.toolName} />}
        {tool.toolDescription && <p>{tool.toolDescription}</p>}
        <dl>
            <dt>État</dt>
            <dd>
                {tool.currentLoan
                    ? `Chez ${fullName(tool.currentLoan.borrower)}. ${dueLabel(tool.currentLoan.dueDate)}.`
                    : toolStatusLabel[tool.toolStatus]}
            </dd>
            <dt>Lieu</dt>
            <dd>{tool.location.locationName}</dd>
            <dt>Catégorie</dt>
            <dd>{tool.category.categoryName}</dd>
            {tool.toolPrice > 0 && (
                <>
                    <dt>Prix</dt>
                    <dd>{formatPrice(tool.toolPrice)}</dd>
                </>
            )}
            <dt>Prêts</dt>
            <dd>{tool.nbLoaning ? plural(tool.nbLoaning, 'fois', 'fois') : 'Jamais prêté'}</dd>
            {tool.link && (
                <>
                    <dt>Magasin</dt>
                    <dd>
                        <a href={tool.link} target="_blank" rel="noopener noreferrer">
                            Voir la page du produit
                        </a>
                    </dd>
                </>
            )}
        </dl>
    </div>
);

function ToolForm({
    tool,
    locations,
    categories,
    onDone,
}: {
    tool?: Tool;
    locations: Location[];
    categories: Category[];
    onDone: (message: string) => Promise<void>;
}) {
    return (
        <Form
            submitLabel={tool ? 'Enregistrer' : 'Ajouter l’outil'}
            onSubmit={async (data) => {
                await api(tool ? `/tools/${tool.id}` : '/tools', tool ? 'PATCH' : 'POST', await preparePhoto(data));
                await onDone(tool ? 'Outil modifié' : 'Outil ajouté');
            }}
        >
            <Field name="toolName" label="Nom" defaultValue={tool?.toolName} maxLength={80} />
            <div className="field-row">
                <Select name="toolCategoryId" label="Catégorie" defaultValue={tool?.category.id ?? ''}>
                    <option value="">Choisir</option>
                    {categories.map((category) => (
                        <option key={category.id} value={category.id}>
                            {category.categoryName}
                        </option>
                    ))}
                </Select>
                <Select
                    name="locationId"
                    label="Lieu"
                    defaultValue={tool?.location.id ?? (locations.length === 1 ? locations[0]!.id : '')}
                >
                    <option value="">Choisir</option>
                    {locations.map((location) => (
                        <option key={location.id} value={location.id}>
                            {location.locationName}
                        </option>
                    ))}
                </Select>
            </div>
            <PhotoField current={tool?.toolImageUrl} />
            <TextArea
                name="toolDescription"
                label="Description (facultatif)"
                defaultValue={tool?.toolDescription}
                maxLength={500}
            />
            <div className="field-row">
                <Field
                    name="toolPrice"
                    label="Prix en euros"
                    inputMode="decimal"
                    defaultValue={tool ? String(tool.toolPrice).replace('.', ',') : '0'}
                />
                {tool?.toolStatus !== 'BORROWED' && (
                    <Select name="toolStatus" label="État" defaultValue={tool?.toolStatus ?? 'AVAILABLE'}>
                        {(['AVAILABLE', 'RESERVED', 'DAMAGED', 'MAINTENANCE', 'LOST'] as const).map((value) => (
                            <option key={value} value={value}>
                                {toolStatusLabel[value]}
                            </option>
                        ))}
                    </Select>
                )}
            </div>
            <Field
                name="link"
                label="Lien du magasin (facultatif)"
                type="url"
                placeholder="https://"
                defaultValue={tool?.link ?? ''}
            />
        </Form>
    );
}
