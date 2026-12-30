import fs from 'node:fs';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '@config/db';
import { envSchema } from '@config/env';
import {
    app,
    createBorrower,
    createCategory,
    createLocation,
    createTool,
    createUser,
    PASSWORD,
    TestUser,
} from './helpers';

describe('profil', () => {
    it('ne permet pas de devenir admin', async () => {
        const user = await createUser();
        await user.patch('/users/me').send({ name: 'Nouveau', role: 'ADMIN' }).expect(200);
        const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
        expect(stored).toMatchObject({ name: 'Nouveau', role: 'USER' });
        await user.patch('/users/me').send({ role: 'ADMIN' }).expect(400);
    });

    it('ne permet pas de changer le mot de passe par cette route', async () => {
        const user = await createUser();
        await user.patch('/users/me').send({ name: 'Guy', password: 'EnClair12345' }).expect(200);
        const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
        expect(stored.password).toBe(user.password);
    });

    it('ne renvoie ni mot de passe ni jeton', async () => {
        const res = await (await createUser()).get('/users/me').expect(200);
        expect(Object.keys(res.body.data).sort()).toEqual(['createdAt', 'email', 'id', 'name', 'role']);
    });

    it('demande le mot de passe pour changer d’e-mail', async () => {
        const [user, other] = [await createUser(), await createUser()];
        await user.patch('/users/me').send({ email: 'neuf@test.fr' }).expect(400);
        await user.patch('/users/me').send({ email: 'neuf@test.fr', password: 'faux' }).expect(400);
        await user.patch('/users/me').send({ email: other.email, password: PASSWORD }).expect(409);
        await user.patch('/users/me').send({ email: 'neuf@test.fr', password: PASSWORD }).expect(200);
    });
});

describe('rôle admin', () => {
    it('réserve la gestion des catégories aux admins', async () => {
        const [user, admin] = [await createUser(), await createUser('ADMIN')];
        const category = await createCategory();
        await user.post('/categories').send({ categoryName: 'X' }).expect(403);
        await user.put(`/categories/${category.id}`).send({ categoryName: 'X' }).expect(403);
        await user.delete(`/categories/${category.id}`).expect(403);

        const created = await admin.post('/categories').send({ categoryName: 'Perceuses' }).expect(201);
        await admin.post('/categories').send({ categoryName: 'Perceuses' }).expect(409);
        await admin.put(`/categories/${created.body.data.id}`).send({ categoryName: 'Visseuses' }).expect(200);
        await admin.delete(`/categories/${created.body.data.id}`).expect(200);
        await admin.delete('/categories/inconnue').expect(404);
    });

    it('retire l’accès dès que le rôle change', async () => {
        const admin = await createUser('ADMIN');
        await prisma.user.update({ where: { id: admin.id }, data: { role: 'USER' } });
        await admin.post('/categories').send({ categoryName: 'X' }).expect(403);
    });

    it('garde une catégorie utilisée', async () => {
        const admin = await createUser('ADMIN');
        const tool = await createTool(admin.id);
        await admin.delete(`/categories/${tool.toolCategoryId}`).expect(409);
    });
});

describe('cloisonnement entre utilisateurs', () => {
    let owner: TestUser;
    let intruder: TestUser;
    beforeEach(async () => {
        owner = await createUser();
        intruder = await createUser();
    });

    it('cache les outils, emplacements et projets des autres', async () => {
        const tool = await createTool(owner.id);
        const project = await prisma.project.create({
            data: {
                userId: owner.id,
                projectName: 'Abri',
                projectDescription: '',
                projectBudget: 0,
                projectStartDate: new Date(),
            },
        });
        for (const path of [`/tools/${tool.id}`, `/locations/${tool.locationId}`, `/projects/${project.id}`]) {
            await intruder.get(path).expect(404);
            await intruder.patch(path).send({}).expect(404);
            await intruder.delete(path).expect(404);
        }
        for (const path of ['/tools', '/locations', '/projects']) {
            expect((await intruder.get(path)).body.data).toEqual([]);
        }
        expect(await prisma.tool.count()).toBe(1);
        expect(await prisma.project.count()).toBe(1);
    });

    it('refuse de ranger un outil chez quelqu’un d’autre', async () => {
        const [category, location] = [await createCategory(), await createLocation(owner.id)];
        const body = { toolName: 'Scie', toolCategoryId: category.id, locationId: location.id };
        await intruder.post('/tools').send(body).expect(404);
        const mine = await createTool(intruder.id);
        await intruder.patch(`/tools/${mine.id}`).send({ locationId: location.id }).expect(404);
    });

    it('ignore un userId envoyé par le client', async () => {
        const [category, location] = [await createCategory(), await createLocation(intruder.id)];
        await intruder
            .post('/tools')
            .send({ toolName: 'Scie', toolCategoryId: category.id, locationId: location.id, userId: owner.id })
            .expect(201);
        expect((await prisma.tool.findFirstOrThrow()).userId).toBe(intruder.id);
    });

    it('refuse de prêter l’outil d’un autre, ou à son contact', async () => {
        const [theirs, mine] = [await createTool(owner.id), await createTool(intruder.id)];
        const [theirContact, myContact] = [await createBorrower(owner.id), await createBorrower(intruder.id)];
        await intruder
            .post('/loans')
            .send({ borrowerId: myContact.id, toolIds: [theirs.id] })
            .expect(409);
        await intruder
            .post('/loans')
            .send({ borrowerId: theirContact.id, toolIds: [mine.id] })
            .expect(404);
        await intruder.get(`/borrowers/${theirContact.id}`).expect(404);
        await intruder.patch(`/borrowers/${theirContact.id}`).send({ firstName: 'X' }).expect(404);
        await intruder.delete(`/borrowers/${theirContact.id}`).expect(404);

        const loan = await owner
            .post('/loans')
            .send({ borrowerId: theirContact.id, toolIds: [theirs.id] })
            .expect(201);
        const items = [{ toolId: theirs.id, status: 'RETURNED' }];
        await intruder.post(`/loans/${loan.body.data.id}/return`).send({ items }).expect(404);
    });

    it('refuse d’associer l’outil d’un autre à un projet', async () => {
        const project = await intruder
            .post('/projects')
            .send({ projectName: 'Abri', projectStartDate: '2026-01-01' })
            .expect(201);
        const theirs = await createTool(owner.id);
        await intruder
            .put(`/projects/${project.body.data.id}/tools`)
            .send({ toolIds: [theirs.id] })
            .expect(404);
    });
});

describe('photos', () => {
    const send = async (buffer: Buffer, filename: string, contentType: string) => {
        const user = await createUser();
        return user
            .post('/locations')
            .field('locationName', 'Garage')
            .attach('image', buffer, { filename, contentType });
    };

    it('refuse un script déguisé en image', async () => {
        const res = await send(Buffer.from('<script>alert(1)</script>'), 'photo.png', 'image/png');
        expect(res.status).toBe(400);
        expect(await prisma.location.count()).toBe(0);
    });

    it('refuse le SVG, qui peut contenir du code', async () => {
        const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>');
        expect((await send(svg, 'a.png', 'image/png')).status).toBe(400);
    });

    it('refuse un fichier de plus de 5 Mo', async () => {
        const res = await send(Buffer.alloc(5 * 1024 * 1024 + 1), 'a.png', 'image/png');
        expect(res.status).toBe(400);
        expect(res.body.message).toContain('5 Mo');
    });
});

describe('réponses de l’API', () => {
    it('cache le détail d’une panne et donne un identifiant', async () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        const spy = vi.spyOn(prisma, '$queryRaw').mockRejectedValueOnce(new Error('mot de passe postgres: secret'));
        const res = await request(app).get('/api/v1/health').expect(500);
        expect(JSON.stringify(res.body)).not.toContain('secret');
        const id = res.body.message.match(/\((\w{8})\)/)[1];
        expect(log.mock.calls[0]![0]).toContain(id);
        spy.mockRestore();
        log.mockRestore();
    });

    it('envoie les en-têtes de sécurité', async () => {
        const res = await request(app).get('/api/v1/health').expect(200);
        expect(res.headers['x-powered-by']).toBeUndefined();
        expect(res.headers['x-content-type-options']).toBe('nosniff');
        expect(res.headers['content-security-policy']).toBeTruthy();
    });

    it('n’autorise que le site configuré', async () => {
        const from = (origin: string) => request(app).get('/api/v1/health').set('Origin', origin);
        expect((await from('https://pirate.example')).headers['access-control-allow-origin']).toBeUndefined();
        expect((await from('http://localhost:3000')).headers['access-control-allow-origin']).toBe(
            'http://localhost:3000'
        );
    });

    it('répond proprement au JSON cassé et aux adresses inconnues', async () => {
        const res = await request(app).post('/api/v1/auth/login').type('json').send('{"email":').expect(400);
        expect(res.body.message).toBe('Requête invalide');
        await request(app).get('/nulle-part').expect(404);
    });

    it('traite une tentative d’injection SQL comme du texte', async () => {
        const user = await createUser();
        await createTool(user.id);
        const res = await user.get('/tools').query({ search: '\' OR 1=1; DROP TABLE "Tool"; --' }).expect(200);
        expect(res.body.data).toEqual([]);
        expect(await prisma.tool.count()).toBe(1);
    });

    it('refuse un lien javascript:', async () => {
        const user = await createUser();
        const tool = await createTool(user.id);
        await user.patch(`/tools/${tool.id}`).send({ link: 'javascript:alert(1)' }).expect(400);
    });
});

describe('configuration', () => {
    const valid = { DATABASE_URL: 'postgresql://x', ACCESS_TOKEN_SECRET: 'x'.repeat(32) };
    it('refuse un secret court ou absent', () => {
        expect(envSchema.safeParse(valid).success).toBe(true);
        expect(envSchema.safeParse({ ...valid, ACCESS_TOKEN_SECRET: 'court' }).success).toBe(false);
        expect(envSchema.safeParse({ DATABASE_URL: 'x' }).success).toBe(false);
    });

    it('aucun fichier .env n’est suivi par Git', () => {
        expect(fs.readFileSync('../.gitignore', 'utf8')).toMatch(/^\.env$/m);
    });
});
