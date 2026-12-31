'use client';

import { useState } from 'react';
import { BackupSection } from '@/components/BackupSection';
import { Confirm, Dialog } from '@/components/Dialog';
import { Field, Form } from '@/components/Form';
import { Loaded, Page } from '@/components/Page';
import { useToast } from '@/components/Toast';
import { api, setAccessToken } from '@/lib/api';
import { useSession } from '@/lib/session';
import type { Category, User } from '@/lib/types';
import { useApi } from '@/lib/useApi';

export default function AccountPage() {
    const { user, setUser, logout, clear } = useSession();
    const [deleting, setDeleting] = useState(false);
    const [version, setVersion] = useState(0);
    const toast = useToast();
    if (!user) return null;

    return (
        <Page
            title="Compte"
            summary={user.email}
            action={
                <button
                    className="button button-ink"
                    onClick={() => logout().catch((e: Error) => toast(e.message, true))}
                >
                    Se déconnecter
                </button>
            }
        >
            <div className="account">
                <section>
                    <h2>Profil</h2>
                    <Form
                        key={`profil-${version}`}
                        submitLabel="Enregistrer"
                        onSubmit={async (data) => {
                            const [name, email, password] = ['name', 'email', 'password'].map((key) =>
                                String(data.get(key))
                            );
                            const changesEmail = email!.trim().toLowerCase() !== user.email;
                            setUser(
                                await api<User>('/users/me', 'PATCH', {
                                    name,
                                    ...(changesEmail && { email, password }),
                                })
                            );
                            setVersion(version + 1);
                            toast('Profil enregistré');
                        }}
                    >
                        <Field name="name" label="Prénom" defaultValue={user.name} autoComplete="given-name" />
                        <Field
                            name="email"
                            label="E-mail"
                            type="email"
                            defaultValue={user.email}
                            autoComplete="email"
                        />
                        <Field
                            name="password"
                            label="Mot de passe"
                            type="password"
                            autoComplete="current-password"
                            hint="Seulement pour changer d’e-mail"
                        />
                    </Form>
                </section>
                <section>
                    <h2>Mot de passe</h2>
                    <Form
                        key={`mdp-${version}`}
                        submitLabel="Changer le mot de passe"
                        onSubmit={async (data) => {
                            const { accessToken } = await api<{ accessToken: string }>(
                                '/auth/password',
                                'PUT',
                                Object.fromEntries(data)
                            );
                            setAccessToken(accessToken);
                            setVersion(version + 1);
                            toast('Mot de passe changé. Tes autres appareils sont déconnectés.');
                        }}
                    >
                        <Field
                            name="currentPassword"
                            label="Mot de passe actuel"
                            type="password"
                            autoComplete="current-password"
                        />
                        <Field
                            name="newPassword"
                            label="Nouveau mot de passe"
                            type="password"
                            autoComplete="new-password"
                            hint="10 caractères minimum, avec une majuscule et un chiffre"
                        />
                    </Form>
                </section>
                <BackupSection />
                {user.role === 'ADMIN' && <Categories />}
                <section>
                    <h2>Supprimer mon compte</h2>
                    <p>Tes outils, projets, prêts et photos seront effacés définitivement.</p>
                    <button className="button button-danger" onClick={() => setDeleting(true)}>
                        Supprimer mon compte
                    </button>
                </section>
            </div>
            {deleting && (
                <Dialog title="Supprimer ton compte ?" onClose={() => setDeleting(false)}>
                    <Form
                        submitLabel="Tout supprimer"
                        danger
                        onSubmit={async (data) => {
                            await api('/auth/account', 'DELETE', { password: data.get('password') });
                            toast('Compte supprimé');
                            clear();
                        }}
                    >
                        <p>Cette action est définitive. Entre ton mot de passe pour confirmer.</p>
                        <Field name="password" label="Mot de passe" type="password" autoComplete="current-password" />
                    </Form>
                </Dialog>
            )}
        </Page>
    );
}

// Visible par les admins ; l'API vérifie le rôle de son côté.
function Categories() {
    const categories = useApi<Category[]>('/categories');
    const [removing, setRemoving] = useState<Category | null>(null);
    const [version, setVersion] = useState(0);
    const toast = useToast();
    return (
        <section>
            <h2>Catégories</h2>
            <Form
                key={version}
                submitLabel="Ajouter la catégorie"
                onSubmit={async (data) => {
                    await api('/categories', 'POST', Object.fromEntries(data));
                    setVersion(version + 1);
                    toast('Catégorie ajoutée');
                    await categories.reload();
                }}
            >
                <Field name="categoryName" label="Nouvelle catégorie" />
            </Form>
            <Loaded error={categories.error} ready={Boolean(categories.data)} retry={categories.reload}>
                <ul className="lines scroll">
                    {categories.data?.map((category) => (
                        <li key={category.id}>
                            {category.categoryName}
                            <button className="button-plain" onClick={() => setRemoving(category)}>
                                Supprimer<span className="sr-only"> {category.categoryName}</span>
                            </button>
                        </li>
                    ))}
                </ul>
            </Loaded>
            {removing && (
                <Confirm
                    title={`Supprimer « ${removing.categoryName} » ?`}
                    text="Elle disparaîtra pour tous les utilisateurs."
                    action="Supprimer la catégorie"
                    onClose={() => setRemoving(null)}
                    onConfirm={async () => {
                        await api(`/categories/${removing.id}`, 'DELETE');
                        setRemoving(null);
                        toast('Catégorie supprimée');
                        await categories.reload();
                    }}
                />
            )}
        </section>
    );
}
