import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@config/db';
import { createBorrower, createTool, createUser, TestUser } from './helpers';

let user: TestUser;
let borrowerId: string;
beforeEach(async () => {
    user = await createUser();
    borrowerId = (await createBorrower(user.id)).id;
});
const lend = (toolIds: string[], extra = {}) => user.post('/loans').send({ borrowerId, toolIds, ...extra });
const statusOf = async (id: string) => (await prisma.tool.findUniqueOrThrow({ where: { id } })).toolStatus;

describe('prêts', () => {
    it('prête un outil et indique qui l’a', async () => {
        const tool = await createTool(user.id);
        await lend([tool.id], { dueDate: '2027-01-15' }).expect(201);
        const res = await user.get(`/tools/${tool.id}`).expect(200);
        expect(res.body.data).toMatchObject({ toolStatus: 'BORROWED', nbLoaning: 1 });
        expect(res.body.data.currentLoan.borrower.firstName).toMatch(/^Karim/);
        expect(res.body.data.currentLoan.dueDate).toBe('2027-01-15T00:00:00.000Z');
    });

    it('gère un retour en plusieurs fois', async () => {
        const [a, b] = [await createTool(user.id), await createTool(user.id)];
        const loan = (await lend([a.id, b.id]).expect(201)).body.data;
        const giveBack = (toolId: string, status: string) =>
            user.post(`/loans/${loan.id}/return`).send({ items: [{ toolId, status }] });

        const first = await giveBack(a.id, 'RETURNED').expect(200);
        expect(first.body.data.loanStatus).toBe('PARTIALLY_RETURNED');
        await user.delete(`/borrowers/${borrowerId}`).expect(409);
        const second = await giveBack(b.id, 'LOST').expect(200);
        expect(second.body.data.loanStatus).toBe('COMPLETED');
        expect(second.body.data.returnDate).toBeTruthy();
        expect([await statusOf(a.id), await statusOf(b.id)]).toEqual(['AVAILABLE', 'LOST']);
        await giveBack(a.id, 'RETURNED').expect(409);
    });

    it('ne prête rien si un seul des outils manque', async () => {
        const [ok, broken] = [await createTool(user.id), await createTool(user.id)];
        await user.patch(`/tools/${broken.id}`).send({ toolStatus: 'DAMAGED' });
        await lend([ok.id, broken.id]).expect(409);
        expect(await statusOf(ok.id)).toBe('AVAILABLE');
        expect(await prisma.loan.count()).toBe(0);
    });

    it('n’accepte qu’un prêt quand deux arrivent en même temps', async () => {
        const tool = await createTool(user.id);
        const results = await Promise.all([lend([tool.id]), lend([tool.id]), lend([tool.id])]);
        expect(results.map((res) => res.status).sort()).toEqual([201, 409, 409]);
        expect(await prisma.loan.count()).toBe(1);
    });

    it('termine le prêt quand les deux derniers outils rentrent en même temps', async () => {
        const [a, b] = [await createTool(user.id), await createTool(user.id)];
        const loan = (await lend([a.id, b.id])).body.data;
        await Promise.all(
            [a, b].map((tool) =>
                user.post(`/loans/${loan.id}/return`).send({ items: [{ toolId: tool.id, status: 'RETURNED' }] })
            )
        );
        expect((await prisma.loan.findFirstOrThrow()).loanStatus).toBe('COMPLETED');
    });

    it('protège un outil prêté : ni suppression, ni changement de statut', async () => {
        const tool = await createTool(user.id);
        await lend([tool.id]);
        await user.delete(`/tools/${tool.id}`).expect(409);
        await user.patch(`/tools/${tool.id}`).send({ toolStatus: 'AVAILABLE' }).expect(409);
        await user.patch(`/tools/${tool.id}`).send({ toolName: 'Renommé' }).expect(200);
    });

    it('refuse un prêt vide et un retour hors du prêt', async () => {
        await lend([]).expect(400);
        const [a, other] = [await createTool(user.id), await createTool(user.id)];
        const loan = (await lend([a.id])).body.data;
        const items = [{ toolId: other.id, status: 'RETURNED' }];
        await user.post(`/loans/${loan.id}/return`).send({ items }).expect(404);
        expect((await user.get('/loans').expect(200)).body.data).toHaveLength(1);
    });
});

describe('personnes', () => {
    it('ajoute, modifie, liste et supprime', async () => {
        const created = await user
            .post('/borrowers')
            .send({ firstName: 'Awa', phone: '', email: 'awa@test.fr' })
            .expect(201);
        expect(created.body.data.phone).toBeNull();
        await user.post('/borrowers').send({ firstName: 'Awa', email: 'AWA@test.fr' }).expect(409);
        await user.get(`/borrowers/${created.body.data.id}`).expect(200);
        await user.patch(`/borrowers/${created.body.data.id}`).send({ phone: '0600000000' }).expect(200);
        expect((await user.get('/borrowers')).body.data).toHaveLength(2);
        await user.delete(`/borrowers/${created.body.data.id}`).expect(200);
    });

    it('garde une personne qui n’a pas tout rendu', async () => {
        await lend([(await createTool(user.id)).id]);
        await user.delete(`/borrowers/${borrowerId}`).expect(409);
    });
});
