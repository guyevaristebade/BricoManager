'use client';

import Link from 'next/link';
import { Empty, Loaded, Page } from '@/components/Page';
import { Storage } from '@/components/Storage';
import { Tape } from '@/components/Tape';
import { activeLoans, daysLate, dueLabel, fullName, plural } from '@/lib/format';
import { useSession } from '@/lib/session';
import type { Loan, Project, Tool } from '@/lib/types';
import { useApi } from '@/lib/useApi';

export default function HomePage() {
    const { user } = useSession();
    const tools = useApi<Tool[]>('/tools');
    const loans = useApi<Loan[]>('/loans');
    const projects = useApi<Project[]>('/projects');
    const ready = Boolean(tools.data && loans.data && projects.data);
    const reload = () => Promise.all([tools.reload(), loans.reload(), projects.reload()]);

    const home = tools.data?.filter((tool) => tool.toolStatus === 'AVAILABLE').length ?? 0;
    const toFix = tools.data?.filter((tool) => ['DAMAGED', 'MAINTENANCE', 'LOST'].includes(tool.toolStatus)) ?? [];
    const active = projects.data?.filter((project) => project.projectStatus === 'IN_PROGRESS') ?? [];
    const out = activeLoans(loans.data);

    return (
        <Page
            title={`Bonjour ${user?.name}`}
            summary={
                ready && tools.data!.length
                    ? `${plural(home, 'outil')} à sa place sur ${tools.data!.length}.`.replace(
                          'outils à sa',
                          'outils à leur'
                      )
                    : undefined
            }
        >
            <Loaded error={tools.error ?? loans.error ?? projects.error} ready={ready} retry={reload}>
                {tools.data?.length === 0 ? (
                    <Empty
                        title="Ton mur est vide"
                        text="Commence par créer un lieu de rangement, puis ajoute tes outils."
                        action={
                            <Link className="button" href="/app/emplacements">
                                Créer un lieu
                            </Link>
                        }
                    />
                ) : (
                    <div className="home-grid">
                        <section>
                            <h2>À récupérer</h2>
                            {out.length ? (
                                <ul className="rows">
                                    {out.map((loan) => (
                                        <li key={loan.id}>
                                            <Link href="/app/prets">
                                                <strong>{fullName(loan.borrower)}</strong>
                                                <span>
                                                    {loan.loanItems
                                                        .filter((item) => item.itemStatus === 'BORROWED')
                                                        .map((item) => item.tool.toolName)
                                                        .join(', ')}
                                                </span>
                                                <span className={daysLate(loan.dueDate) ? 'late' : 'muted'}>
                                                    {dueLabel(loan.dueDate)}
                                                </span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="muted">Aucun outil prêté en ce moment.</p>
                            )}
                        </section>
                        <section>
                            <h2>Projets en cours</h2>
                            {active.length ? (
                                <ul className="rows">
                                    {active.map((project) => (
                                        <li key={project.id}>
                                            <Link href="/app/projets">
                                                <strong>{project.projectName}</strong>
                                                <Tape
                                                    value={project.projectProgress}
                                                    label={`Avancement de ${project.projectName}`}
                                                />
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="muted">Aucun projet en cours.</p>
                            )}
                        </section>
                        {toFix.length > 0 && (
                            <section>
                                <h2>À réparer ou à remplacer</h2>
                                <p>{toFix.map((tool) => tool.toolName).join(', ')}</p>
                            </section>
                        )}
                    </div>
                )}
            </Loaded>
            <Storage />
        </Page>
    );
}
