import sharp from 'sharp';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@config/db';
import { MAX_IMAGES } from '@common/services/image.service';
import { app, PASSWORD, createCategory, createLocation, createTool, createUser, photo, TestUser } from './helpers';

let user: TestUser;
beforeEach(async () => {
    user = await createUser();
});
// Vrai si la photo est encore servie par l'API
const exists = async (url: string) => (await request(app).get(url)).status === 200;

describe('outils', () => {
    it('ajoute un outil depuis un formulaire avec photo', async () => {
        const [category, location] = [await createCategory(), await createLocation(user.id)];
        const res = await user
            .post('/tools')
            .field({
                toolName: 'Perceuse',
                toolPrice: '49,90',
                toolCategoryId: category.id,
                locationId: location.id,
                link: '',
            })
            .attach('image', await photo(), 'photo.jpg')
            .expect(201);
        expect(res.body.data).toMatchObject({
            toolName: 'Perceuse',
            toolPrice: 49.9,
            toolStatus: 'AVAILABLE',
            nbLoaning: 0,
            link: null,
            currentLoan: null,
            location: { locationName: location.locationName },
        });

        const image = await request(app).get(res.body.data.toolImageUrl).expect(200);
        const metadata = await sharp(image.body).metadata();
        expect(metadata).toMatchObject({ format: 'webp', width: 1200 });
        expect(metadata.exif).toBeUndefined(); // plus de position GPS
    });

    it('ajoute un outil sans photo', async () => {
        const [category, location] = [await createCategory(), await createLocation(user.id)];
        const body = { toolName: 'Scie', toolCategoryId: category.id, locationId: location.id };
        await user.post('/tools').send(body).expect(201);
        await user.post('/tools').send(body).expect(409);
    });

    it.each([
        ['nom vide', { toolName: '  ' }],
        ['prix négatif', { toolPrice: '-3' }],
        ['prix illisible', { toolPrice: 'cher' }],
        ['statut « prêté » forcé', { toolStatus: 'BORROWED' }],
        ['description trop longue', { toolDescription: 'x'.repeat(501) }],
    ])('refuse : %s', async (_label, change) => {
        const tool = await createTool(user.id);
        await user.patch(`/tools/${tool.id}`).send(change).expect(400);
    });

    it('modifie seulement les champs envoyés', async () => {
        const tool = await createTool(user.id, 'Scie');
        const res = await user.patch(`/tools/${tool.id}`).send({ toolStatus: 'DAMAGED' }).expect(200);
        expect(res.body.data).toMatchObject({ toolName: 'Scie', toolPrice: 10, toolStatus: 'DAMAGED' });
    });

    it('supprime vraiment l’outil et sa photo', async () => {
        const tool = await createTool(user.id);
        const res = await user
            .patch(`/tools/${tool.id}`)
            .attach('image', await photo(), 'a.jpg')
            .expect(200);
        const file = res.body.data.toolImageUrl;
        expect(await exists(file)).toBe(true);
        await user.delete(`/tools/${tool.id}`).expect(200);
        expect(await prisma.tool.count()).toBe(0);
        expect(await exists(file)).toBe(false);
        await user.get(`/tools/${tool.id}`).expect(404);
    });

    it('cherche et filtre', async () => {
        await createTool(user.id, 'Perceuse Bosch');
        const saw = await createTool(user.id, 'Scie sauteuse');
        await user.patch(`/tools/${saw.id}`).send({ toolStatus: 'LOST' });
        const names = async (query: object) =>
            (await user.get('/tools').query(query).expect(200)).body.data.map((t: { toolName: string }) => t.toolName);
        expect(await names({})).toEqual(['Perceuse Bosch', 'Scie sauteuse']);
        expect(await names({ search: 'bosch' })).toEqual(['Perceuse Bosch']);
        expect(await names({ status: 'LOST' })).toEqual(['Scie sauteuse']);
        expect(await names({ locationId: saw.locationId })).toEqual(['Scie sauteuse']);
        expect(await names({ status: 'inconnu' })).toHaveLength(2);
        expect(await names({ search: '', status: '', locationId: '', categoryId: '' })).toHaveLength(2);
    });
});

describe('photos', () => {
    const add = async (name: string) =>
        (
            await user
                .post('/locations')
                .field('locationName', name)
                .attach('image', await photo(), 'a.jpg')
        ).body;

    it('sert une petite version pour les listes, gardée par le navigateur', async () => {
        const url = (await add('Garage')).data.locationImgUrl;
        const [large, small] = [await request(app).get(url), await request(app).get(`${url}?size=small`)];
        expect((await sharp(large.body).metadata()).width).toBe(1200);
        expect((await sharp(small.body).metadata()).width).toBe(480);
        expect(small.headers).toMatchObject({
            'content-type': 'image/webp',
            'cache-control': 'private, max-age=31536000, immutable',
            'x-content-type-options': 'nosniff',
        });
        await request(app).get(url).set('If-None-Match', large.headers.etag!).expect(304);
        await request(app).get('/api/v1/images/inconnue').expect(404);
    });

    it('ne renvoie jamais le contenu des photos dans les listes', async () => {
        await add('Garage');
        const list = await user.get('/locations').expect(200);
        expect(Object.keys(list.body.data[0]).sort()).toEqual(
            ['_count', 'id', 'locationImgUrl', 'locationName', 'locationPublicId', 'userId'].sort()
        );
    });

    it('limite le nombre de photos par compte', async () => {
        const empty = new Uint8Array();
        await prisma.image.createMany({
            data: Array.from({ length: MAX_IMAGES }, () => ({ userId: user.id, data: empty, thumbnail: empty })),
        });
        expect((await add('Garage')).status).toBe(409);
        expect(await prisma.location.count()).toBe(0);
    });

    it('efface les photos avec le compte', async () => {
        await add('Garage');
        await user.delete('/auth/account').send({ password: PASSWORD }).expect(200);
        expect(await prisma.image.count()).toBe(0);
    });
});

describe('emplacements', () => {
    it('ajoute un emplacement avec photo, puis remplace la photo', async () => {
        const created = await user
            .post('/locations')
            .field('locationName', 'Atelier')
            .attach('image', await photo(), 'a.jpg')
            .expect(201);
        const before = created.body.data.locationImgUrl;
        const updated = await user
            .patch(`/locations/${created.body.data.id}`)
            .attach('image', await photo(), 'a.jpg')
            .expect(200);
        expect(await exists(before)).toBe(false);
        expect(await exists(updated.body.data.locationImgUrl)).toBe(true);
        expect(updated.body.data.locationName).toBe('Atelier');
    });

    it('ne laisse pas de photo orpheline si le nom est déjà pris', async () => {
        await user.post('/locations').send({ locationName: 'Atelier' }).expect(201);
        await user
            .post('/locations')
            .field('locationName', 'Atelier')
            .attach('image', await photo(), 'a.jpg')
            .expect(409);
        expect(await prisma.image.count()).toBe(0);
    });

    it('garde un emplacement tant qu’il contient des outils', async () => {
        const tool = await createTool(user.id);
        const res = await user.get(`/locations/${tool.locationId}`).expect(200);
        expect(res.body.data.tools).toHaveLength(1);
        await user.delete(`/locations/${tool.locationId}`).expect(409);
        await user.delete(`/tools/${tool.id}`).expect(200);
        await user.delete(`/locations/${tool.locationId}`).expect(200);
    });
});

describe('projets', () => {
    const create = async (body = {}) =>
        (await user.post('/projects').send({ projectName: 'Terrasse', projectStartDate: '2026-04-01', ...body })).body
            .data;

    it('crée un projet avec dates et budget', async () => {
        const project = await create({ projectEndDate: '2026-05-01', projectBudget: 500 });
        expect(project).toMatchObject({ projectStatus: 'PLANNED', projectBudget: 500, projectProgress: 0, tools: [] });
        expect(project.projectEndDate).toBe('2026-05-01T00:00:00.000Z');
    });

    it('refuse une fin avant le début, à la création et à la modification', async () => {
        const body = { projectName: 'A', projectStartDate: '2026-04-01', projectEndDate: '2026-03-01' };
        await user.post('/projects').send(body).expect(400);
        const project = await create();
        await user.patch(`/projects/${project.id}`).send({ projectEndDate: '2026-03-01' }).expect(400);
    });

    it('garde la photo quand on modifie le reste', async () => {
        const project = await create();
        const withPhoto = await user
            .patch(`/projects/${project.id}`)
            .attach('image', await photo(), 'a.jpg')
            .expect(200);
        const file = withPhoto.body.data.projectImgUrl;
        await user.patch(`/projects/${project.id}`).send({ projectName: 'Terrasse bois' }).expect(200);
        expect(await exists(file)).toBe(true);
        await user.delete(`/projects/${project.id}`).expect(200);
        expect(await exists(file)).toBe(false);
    });

    it('passe à 100 % quand il est terminé', async () => {
        const project = await create({ projectProgress: 40 });
        const res = await user.patch(`/projects/${project.id}`).send({ projectStatus: 'COMPLETED' }).expect(200);
        expect(res.body.data.projectProgress).toBe(100);
        await user.patch(`/projects/${project.id}`).send({ projectProgress: 120 }).expect(400);
    });

    it('associe et retire des outils', async () => {
        const project = await create();
        const [saw, drill] = [await createTool(user.id, 'Scie'), await createTool(user.id, 'Perceuse')];
        const set = (toolIds: string[]) => user.put(`/projects/${project.id}/tools`).send({ toolIds });
        const res = await set([saw.id, drill.id, saw.id]).expect(200);
        expect(res.body.data.tools.map((t: { toolName: string }) => t.toolName)).toEqual(['Perceuse', 'Scie']);
        expect((await set([]).expect(200)).body.data.tools).toEqual([]);
    });
});

describe('place restante', () => {
    it('donne la taille de la base et compte seulement ses propres photos', async () => {
        const [user, other] = [await createUser(), await createUser()];
        const tool = await createTool(user.id);
        await user
            .patch(`/tools/${tool.id}`)
            .attach('image', await photo(), 'photo.jpg')
            .expect(200);
        const { data } = (await user.get('/users/me/storage').expect(200)).body;
        expect(data.usedBytes).toBeGreaterThan(1_000_000);
        expect(data).toMatchObject({ photos: 1, maxPhotos: 500 });
        expect((await other.get('/users/me/storage')).body.data.photos).toBe(0);
        await request(app).get('/api/v1/users/me/storage').expect(401);
    });
});
