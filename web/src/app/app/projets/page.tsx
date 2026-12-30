'use client';

import { useState } from 'react';
import { Confirm, Dialog } from '@/components/Dialog';
import { Field, Form, PhotoField, Select, TextArea } from '@/components/Form';
import { Empty, Loaded, Page } from '@/components/Page';
import { Tape } from '@/components/Tape';
import { useToast } from '@/components/Toast';
import { api } from '@/lib/api';
import { formatDate, formatPrice, plural, projectStatusLabel, thumbnail, toolStatusLabel } from '@/lib/format';
import type { Project, Tool } from '@/lib/types';
import { preparePhoto } from '@/lib/photo';
import { useApi } from '@/lib/useApi';

type Modal = { kind: 'form'; project?: Project } | { kind: 'tools' | 'delete'; project: Project } | null;

export default function ProjectsPage() {
    const projects = useApi<Project[]>('/projects');
    const [modal, setModal] = useState<Modal>(null);
    const toast = useToast();
    const close = () => setModal(null);
    const done = async (message: string) => {
        close();
        toast(message);
        await projects.reload();
    };

    return (
        <Page
            title="Projets"
            summary={projects.data?.length ? plural(projects.data.length, 'projet') : undefined}
            action={
                <button className="button button-ink" onClick={() => setModal({ kind: 'form' })}>
                    Créer un projet
                </button>
            }
        >
            <Loaded error={projects.error} ready={Boolean(projects.data)} retry={projects.reload}>
                {projects.data?.length ? (
                    <ul className="project-list">
                        {projects.data.map((project) => {
                            const missing = project.tools.filter((tool) => tool.toolStatus !== 'AVAILABLE');
                            return (
                                <li key={project.id}>
                                    {project.projectImgUrl && <img src={thumbnail(project.projectImgUrl)} alt="" />}
                                    <div className="project-main">
                                        <h2>{project.projectName}</h2>
                                        <p className="muted">
                                            {projectStatusLabel[project.projectStatus]}, du{' '}
                                            {formatDate(project.projectStartDate)}
                                            {project.projectEndDate && ` au ${formatDate(project.projectEndDate)}`}
                                            {project.projectBudget > 0 &&
                                                `, budget ${formatPrice(project.projectBudget)}`}
                                        </p>
                                        {project.projectDescription && <p>{project.projectDescription}</p>}
                                        <Tape
                                            value={project.projectProgress}
                                            label={`Avancement de ${project.projectName}`}
                                        />
                                        {project.tools.length > 0 && (
                                            <p>Outils : {project.tools.map((tool) => tool.toolName).join(', ')}</p>
                                        )}
                                        {missing.length > 0 && project.projectStatus !== 'COMPLETED' && (
                                            <p className="late">
                                                Il manque :{' '}
                                                {missing
                                                    .map(
                                                        (t) =>
                                                            `${t.toolName} (${toolStatusLabel[t.toolStatus].toLowerCase()})`
                                                    )
                                                    .join(', ')}
                                            </p>
                                        )}
                                        <div className="row-actions">
                                            <button
                                                className="button-plain"
                                                onClick={() => setModal({ kind: 'form', project })}
                                            >
                                                Modifier<span className="sr-only"> {project.projectName}</span>
                                            </button>
                                            <button
                                                className="button-plain"
                                                onClick={() => setModal({ kind: 'tools', project })}
                                            >
                                                Choisir les outils
                                                <span className="sr-only"> de {project.projectName}</span>
                                            </button>
                                            <button
                                                className="button-plain"
                                                onClick={() => setModal({ kind: 'delete', project })}
                                            >
                                                Supprimer<span className="sr-only"> {project.projectName}</span>
                                            </button>
                                        </div>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                ) : (
                    <Empty
                        title="Aucun projet pour l’instant"
                        text="Une étagère, une terrasse, une fuite à réparer : note ton prochain chantier."
                    />
                )}
            </Loaded>

            {modal?.kind === 'form' && (
                <Dialog title={modal.project ? 'Modifier le projet' : 'Créer un projet'} onClose={close}>
                    <ProjectForm project={modal.project} onDone={done} />
                </Dialog>
            )}
            {modal?.kind === 'tools' && (
                <Dialog title={`Outils pour ${modal.project.projectName}`} onClose={close}>
                    <ProjectTools project={modal.project} onDone={done} />
                </Dialog>
            )}
            {modal?.kind === 'delete' && (
                <Confirm
                    title={`Supprimer « ${modal.project.projectName} » ?`}
                    text="Le projet et sa photo seront effacés définitivement. Tes outils restent."
                    action="Supprimer le projet"
                    onClose={close}
                    onConfirm={async () => {
                        await api(`/projects/${modal.project.id}`, 'DELETE');
                        await done('Projet supprimé');
                    }}
                />
            )}
        </Page>
    );
}

function ProjectForm({ project, onDone }: { project?: Project; onDone: (message: string) => Promise<void> }) {
    const [progress, setProgress] = useState(project?.projectProgress ?? 0);
    return (
        <Form
            submitLabel={project ? 'Enregistrer' : 'Créer le projet'}
            onSubmit={async (data) => {
                await api(
                    project ? `/projects/${project.id}` : '/projects',
                    project ? 'PATCH' : 'POST',
                    await preparePhoto(data)
                );
                await onDone(project ? 'Projet modifié' : 'Projet créé');
            }}
        >
            <Field name="projectName" label="Nom" defaultValue={project?.projectName} maxLength={100} />
            <TextArea
                name="projectDescription"
                label="Description (facultatif)"
                defaultValue={project?.projectDescription}
                maxLength={1000}
            />
            <div className="field-row">
                <Field
                    name="projectStartDate"
                    label="Début"
                    type="date"
                    defaultValue={project?.projectStartDate.slice(0, 10) ?? new Date().toLocaleDateString('sv')}
                />
                <Field
                    name="projectEndDate"
                    label="Fin (facultatif)"
                    type="date"
                    defaultValue={project?.projectEndDate?.slice(0, 10)}
                />
            </div>
            <div className="field-row">
                <Field
                    name="projectBudget"
                    label="Budget en euros"
                    inputMode="decimal"
                    defaultValue={project ? String(project.projectBudget).replace('.', ',') : '0'}
                />
                <Select name="projectStatus" label="État" defaultValue={project?.projectStatus ?? 'PLANNED'}>
                    {Object.entries(projectStatusLabel).map(([value, label]) => (
                        <option key={value} value={value}>
                            {label}
                        </option>
                    ))}
                </Select>
            </div>
            <Field
                name="projectProgress"
                label={`Avancement : ${progress} %`}
                type="range"
                min={0}
                max={100}
                step={5}
                value={progress}
                onChange={(event) => setProgress(Number(event.target.value))}
            />
            <PhotoField current={project?.projectImgUrl} />
        </Form>
    );
}

function ProjectTools({ project, onDone }: { project: Project; onDone: (message: string) => Promise<void> }) {
    const tools = useApi<Tool[]>('/tools');
    const chosen = new Set(project.tools.map((tool) => tool.id));
    return (
        <Loaded error={tools.error} ready={Boolean(tools.data)} retry={tools.reload}>
            {tools.data?.length ? (
                <Form
                    submitLabel="Enregistrer"
                    onSubmit={async (data) => {
                        await api(`/projects/${project.id}/tools`, 'PUT', { toolIds: data.getAll('toolIds') });
                        await onDone('Outils du projet enregistrés');
                    }}
                >
                    <ul className="checks">
                        {tools.data.map((tool) => (
                            <li key={tool.id}>
                                <label>
                                    <input
                                        type="checkbox"
                                        name="toolIds"
                                        value={tool.id}
                                        defaultChecked={chosen.has(tool.id)}
                                    />
                                    {tool.toolName}
                                </label>
                            </li>
                        ))}
                    </ul>
                </Form>
            ) : (
                <p>Ajoute d’abord tes outils dans la page Outils.</p>
            )}
        </Loaded>
    );
}
