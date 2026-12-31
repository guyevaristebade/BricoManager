import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { prisma } from '@config/db';
import { app, createBorrower, createTool, createUser, photo, TestUser } from './helpers';

// Ce que fait l'app : renvoyer chaque photo, puis le reste.
const restore = async (user: TestUser, backup: any) => {
    const images: Record<string, string> = {};
    for (const id of backup.images) {
        const { body } = await request(app).get(`/api/v1/images/${id}`).buffer().expect(200);
        const sent = await user.post('/backup/images').attach('image', body, 'photo.webp').expect(201);
        images[id] = sent.body.data.id;
    }
    return user.post('/backup/restore').send({ ...backup, images });
};

const createWorkshop = async (user: TestUser) => {
    const tool = await createTool(user.id, 'Perceuse');
    await user
        .patch(`/tools/${tool.id}`)
        .attach('image', await photo(), 'photo.jpg')
        .expect(200);
    const borrower = await createBorrower(user.id);
    await user
        .post('/loans')
        .send({ toolIds: [tool.id], borrowerId: borrower.id, dueDate: '2030-01-01' })
        .expect(201);
    const project = await user
        .post('/projects')
        .send({ projectName: 'Terrasse', projectStartDate: '2026-05-01', projectBudget: '120,50' })
        .expect(201);
    await user
        .put(`/projects/${project.body.data.id}/tools`)
        .send({ toolIds: [tool.id] })
        .expect(200);
    return (await user.get('/backup').expect(200)).body.data;
};

describe('sauvegarde', () => {
    it('se récupère à l’identique après une suppression, photo et prêt compris', async () => {
        const user = await createUser();
        const backup = await createWorkshop(user);
        expect(backup.images).toHaveLength(1);
        expect(JSON.stringify(backup)).not.toContain(user.email);

        await prisma.tool.deleteMany({ where: { userId: user.id } });
        await createTool(user.id, 'Ajouté après la copie');
        expect((await restore(user, backup)).status).toBe(200);

        const tools = (await user.get('/tools')).body.data;
        expect(tools).toHaveLength(1);
        expect(tools[0]).toMatchObject({ toolName: 'Perceuse', toolStatus: 'BORROWED', nbLoaning: 1 });
        expect(tools[0].currentLoan.dueDate).toContain('2030-01-01');
        await request(app).get(tools[0].toolImageUrl).expect(200);
        const [project] = (await user.get('/projects')).body.data;
        expect(project).toMatchObject({ projectName: 'Terrasse', projectBudget: 120.5 });
        expect(project.tools).toHaveLength(1);
        expect(await prisma.image.count({ where: { userId: user.id } })).toBe(1);

        const [loan] = (await user.get('/loans')).body.data;
        expect(loan.loanItems[0].toolId).toBe(tools[0].id);
    });

    it('se récupère dans un autre compte sans toucher au premier', async () => {
        const [first, second] = [await createUser(), await createUser()];
        const backup = await createWorkshop(first);
        expect((await restore(second, backup)).status).toBe(200);
        expect((await second.get('/tools')).body.data).toHaveLength(1);
        expect((await first.get('/tools')).body.data).toHaveLength(1);
        expect((await second.get('/backup')).body.data.tools[0].id).not.toBe(backup.tools[0].id);
    });

    it('refuse un fichier abîmé sans rien effacer', async () => {
        const user = await createUser();
        const backup = await createWorkshop(user);
        const stranger = await createTool((await createUser()).id);
        const bad = [
            {},
            { ...backup, images: {}, version: 2 },
            { ...backup, images: {}, locations: [] },
            { ...backup, images: {}, loanItems: [{ ...backup.loanItems[0], toolId: stranger.id }] },
            { ...backup, images: {}, tools: [{ ...backup.tools[0], link: 'javascript:alert(1)' }] },
            { ...backup, images: {}, tools: [backup.tools[0], { ...backup.tools[0], id: 'autre' }] },
        ];
        for (const file of bad) {
            const { status } = await user.post('/backup/restore').send(file);
            expect([400, 409]).toContain(status);
        }
        expect((await user.get('/tools')).body.data).toHaveLength(1);
        expect(await prisma.loanItem.count({ where: { toolId: stranger.id } })).toBe(0);
    });

    it('n’accepte que ses propres photos', async () => {
        const [user, other] = [await createUser(), await createUser()];
        const backup = await createWorkshop(user);
        const images = { [backup.images[0]]: backup.images[0] };
        await other
            .post('/backup/restore')
            .send({ ...backup, images })
            .expect(400);
    });

    it('demande d’être connecté', async () => {
        await request(app).get('/api/v1/backup').expect(401);
        await request(app).post('/api/v1/backup/restore').send({}).expect(401);
        await request(app).post('/api/v1/backup/images').expect(401);
    });
});
