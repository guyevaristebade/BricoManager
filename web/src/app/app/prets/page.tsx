'use client';

import { useState } from 'react';
import { Confirm, Dialog } from '@/components/Dialog';
import { Field, Form, Select } from '@/components/Form';
import { Empty, Loaded, Page } from '@/components/Page';
import { useToast } from '@/components/Toast';
import { api } from '@/lib/api';
import { activeLoans, daysLate, dueLabel, formatDate, plural } from '@/lib/format';
import type { Borrower, Loan, Tool } from '@/lib/types';
import { useApi } from '@/lib/useApi';

type Modal =
    | { kind: 'lend' }
    | { kind: 'lost'; loan: Loan; toolId: string; toolName: string }
    | { kind: 'person' | 'remove'; person: Borrower }
    | null;

export default function LoansPage() {
    const loans = useApi<Loan[]>('/loans');
    const people = useApi<Borrower[]>('/borrowers');
    const [modal, setModal] = useState<Modal>(null);
    const [pending, setPending] = useState<string | null>(null);
    const toast = useToast();
    const close = () => setModal(null);
    const reload = () => Promise.all([loans.reload(), people.reload()]);
    const done = async (message: string) => {
        close();
        toast(message);
        await reload();
    };
    const giveBack = async (loan: Loan, toolId: string, status: 'RETURNED' | 'LOST') => {
        await api(`/loans/${loan.id}/return`, 'POST', { items: [{ toolId, status }] });
        await done(status === 'LOST' ? 'Outil marqué comme perdu' : 'Retour enregistré');
    };

    const active = activeLoans(loans.data);
    const past = loans.data?.filter((loan) => loan.loanStatus !== 'IN_PROGRESS') ?? [];

    return (
        <Page
            title="Prêts"
            summary={active.length ? `${plural(active.length, 'prêt')} en cours` : undefined}
            action={
                <button className="button button-ink" onClick={() => setModal({ kind: 'lend' })}>
                    Prêter un outil
                </button>
            }
        >
            <Loaded error={loans.error ?? people.error} ready={Boolean(loans.data && people.data)} retry={reload}>
                {active.length ? (
                    <ul className="loan-list">
                        {active.map((loan) => (
                            <li key={loan.id}>
                                <header>
                                    <h2>{loan.Borrower.BorrowerName}</h2>
                                    <p className={daysLate(loan.dueDate) ? 'late' : 'muted'}>
                                        {dueLabel(loan.dueDate)}
                                    </p>
                                    {loan.Borrower.BorrowerTel && (
                                        <a href={`tel:${loan.Borrower.BorrowerTel.replace(/[^\d+]/g, '')}`}>
                                            Appeler le {loan.Borrower.BorrowerTel}
                                        </a>
                                    )}
                                </header>
                                <ul>
                                    {loan.items.map((item) => (
                                        <li key={item.id}>
                                            <span>{item.tool.toolName}</span>
                                            {item.itemStatus === 'LOANED' ? (
                                                <span className="row-actions">
                                                    <button
                                                        className="button-plain"
                                                        onClick={() =>
                                                            setModal({
                                                                kind: 'lost',
                                                                loan,
                                                                toolId: item.toolId,
                                                                toolName: item.tool.toolName,
                                                            })
                                                        }
                                                    >
                                                        Perdu<span className="sr-only"> : {item.tool.toolName}</span>
                                                    </button>
                                                    <button
                                                        className="button"
                                                        disabled={pending === item.id}
                                                        onClick={async () => {
                                                            setPending(item.id);
                                                            try {
                                                                await giveBack(loan, item.toolId, 'RETURNED');
                                                            } catch (error) {
                                                                toast((error as Error).message, true);
                                                            } finally {
                                                                setPending(null);
                                                            }
                                                        }}
                                                    >
                                                        Rendu<span className="sr-only"> : {item.tool.toolName}</span>
                                                    </button>
                                                </span>
                                            ) : (
                                                <span className="muted">
                                                    {item.itemStatus === 'LOST' ? 'Perdu' : 'Rendu'}
                                                </span>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <Empty
                        title="Tous tes outils sont là"
                        text="Quand tu prêtes un outil, note-le ici : son ombre restera au mur avec le nom de la personne."
                    />
                )}

                {Boolean(people.data?.length) && (
                    <section className="section">
                        <h2>Personnes</h2>
                        <ul className="lines">
                            {people.data?.map((person) => (
                                <li key={person.id}>
                                    <span>
                                        <strong>{person.BorrowerName}</strong>{' '}
                                        <span className="muted">{person.BorrowerTel}</span>
                                    </span>
                                    <span className="row-actions">
                                        <button
                                            className="button-plain"
                                            onClick={() => setModal({ kind: 'person', person })}
                                        >
                                            Modifier<span className="sr-only"> {person.BorrowerName}</span>
                                        </button>
                                        <button
                                            className="button-plain"
                                            onClick={() => setModal({ kind: 'remove', person })}
                                        >
                                            Supprimer<span className="sr-only"> {person.BorrowerName}</span>
                                        </button>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}
                {past.length > 0 && (
                    <section className="section">
                        <h2>Historique</h2>
                        <ul className="lines">
                            {past.map((loan) => (
                                <li key={loan.id}>
                                    <span>
                                        <strong>{loan.Borrower.BorrowerName}</strong>{' '}
                                        {loan.items
                                            .map(
                                                (item) =>
                                                    item.tool.toolName + (item.itemStatus === 'LOST' ? ' (perdu)' : '')
                                            )
                                            .join(', ')}
                                    </span>
                                    {loan.returnDate && <span className="muted">{formatDate(loan.returnDate)}</span>}
                                </li>
                            ))}
                        </ul>
                    </section>
                )}
            </Loaded>

            {modal?.kind === 'lend' && (
                <Dialog title="Prêter un outil" onClose={close}>
                    <LendForm people={people.data ?? []} onPersonAdded={people.reload} onDone={done} />
                </Dialog>
            )}
            {modal?.kind === 'person' && (
                <Dialog title="Modifier la personne" onClose={close}>
                    <Form
                        submitLabel="Enregistrer"
                        onSubmit={async (data) => {
                            await api(`/borrowers/${modal.person.id}`, 'PATCH', Object.fromEntries(data));
                            await done('Personne modifiée');
                        }}
                    >
                        <Field name="BorrowerName" label="Nom" defaultValue={modal.person.BorrowerName} />
                        <Field
                            name="BorrowerTel"
                            label="Téléphone (facultatif)"
                            type="tel"
                            defaultValue={modal.person.BorrowerTel ?? ''}
                        />
                        <Field
                            name="BorrowerAdress"
                            label="Adresse (facultatif)"
                            defaultValue={modal.person.BorrowerAdress ?? ''}
                        />
                    </Form>
                </Dialog>
            )}
            {modal?.kind === 'remove' && (
                <Confirm
                    title={`Supprimer ${modal.person.BorrowerName} ?`}
                    text="Son historique de prêts sera effacé définitivement."
                    action="Supprimer la personne"
                    onClose={close}
                    onConfirm={async () => {
                        await api(`/borrowers/${modal.person.id}`, 'DELETE');
                        await done('Personne supprimée');
                    }}
                />
            )}
            {modal?.kind === 'lost' && (
                <Confirm
                    title={`« ${modal.toolName} » est perdu ?`}
                    text="Il sortira du prêt et restera dans tes outils avec l’état « Perdu ». Tu pourras le remettre à sa place s’il réapparaît."
                    action="Marquer comme perdu"
                    onClose={close}
                    onConfirm={() => giveBack(modal.loan, modal.toolId, 'LOST')}
                />
            )}
        </Page>
    );
}

function LendForm({
    people,
    onPersonAdded,
    onDone,
}: {
    people: Borrower[];
    onPersonAdded: () => Promise<void>;
    onDone: (message: string) => Promise<void>;
}) {
    const tools = useApi<Tool[]>('/tools?status=AVAILABLE');
    const [borrowerId, setBorrowerId] = useState(people[0]?.id ?? '');

    return (
        <Loaded error={tools.error} ready={Boolean(tools.data)} retry={tools.reload}>
            {tools.data?.length ? (
                <Form
                    submitLabel="Enregistrer le prêt"
                    onSubmit={async (data) => {
                        const toolIds = data.getAll('toolIds');
                        if (!toolIds.length) throw new Error('Choisis au moins un outil');
                        let id = borrowerId;
                        if (!id) {
                            const person = await api<Borrower>('/borrowers', 'POST', {
                                BorrowerName: data.get('BorrowerName'),
                                BorrowerTel: data.get('BorrowerTel'),
                            });
                            // Gardée si le prêt échoue ensuite, pour ne pas créer la personne deux fois
                            id = person.id;
                            await onPersonAdded();
                            setBorrowerId(id);
                        }
                        await api('/loans', 'POST', { borrowerId: id, toolIds, dueDate: data.get('dueDate') });
                        await onDone('Prêt enregistré');
                    }}
                >
                    <fieldset>
                        <legend>Outils à prêter</legend>
                        <ul className="checks">
                            {tools.data.map((tool) => (
                                <li key={tool.id}>
                                    <label>
                                        <input type="checkbox" name="toolIds" value={tool.id} />
                                        {tool.toolName}
                                    </label>
                                </li>
                            ))}
                        </ul>
                    </fieldset>
                    {people.length > 0 && (
                        <Select
                            name="borrowerId"
                            label="À qui ?"
                            value={borrowerId}
                            onChange={(event) => setBorrowerId(event.target.value)}
                        >
                            {people.map((person) => (
                                <option key={person.id} value={person.id}>
                                    {person.BorrowerName}
                                </option>
                            ))}
                            <option value="">Une nouvelle personne</option>
                        </Select>
                    )}
                    {!borrowerId && (
                        <div className="field-row">
                            <Field name="BorrowerName" label="Nom de la personne" />
                            <Field name="BorrowerTel" label="Téléphone (facultatif)" type="tel" />
                        </div>
                    )}
                    <Field name="dueDate" label="À rendre le (facultatif)" type="date" />
                </Form>
            ) : (
                <p>Aucun outil n’est disponible. Ajoute un outil ou enregistre un retour.</p>
            )}
        </Loaded>
    );
}
