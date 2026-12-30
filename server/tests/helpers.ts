import bcrypt from 'bcryptjs';
import sharp from 'sharp';
import request from 'supertest';
import { createApp } from '../src/createApp';
import { prisma } from '@config/db';
import { signAccessToken } from '@common/utils/tokens';

export const app = createApp();
export const PASSWORD = 'Marteau2026';
const hash = bcrypt.hashSync(PASSWORD, 4);
let counter = 0;

type Method = 'get' | 'post' | 'patch' | 'put' | 'delete';

// Un utilisateur connecté, avec des raccourcis pour appeler l'API en son nom.
export const createUser = async (role: 'USER' | 'ADMIN' = 'USER') => {
    const n = ++counter;
    const user = await prisma.user.create({
        data: { email: `user${n}@test.fr`, name: `User ${n}`, password: hash, role, profile: { create: {} } },
    });
    const token = signAccessToken(user.id);
    const call = (method: Method) => (path: string) =>
        request(app)[method](`/api/v1${path}`).set('Authorization', `Bearer ${token}`);
    return {
        ...user,
        token,
        get: call('get'),
        post: call('post'),
        patch: call('patch'),
        put: call('put'),
        delete: call('delete'),
    };
};
export type TestUser = Awaited<ReturnType<typeof createUser>>;

export const createCategory = () => prisma.category.create({ data: { categoryName: `Catégorie ${++counter}` } });
export const createLocation = (userId: string) =>
    prisma.location.create({ data: { userId, locationName: `Garage ${++counter}` } });

export const createTool = async (userId: string, toolName = `Outil ${++counter}`) => {
    const [category, location] = await Promise.all([createCategory(), createLocation(userId)]);
    return prisma.tool.create({
        data: {
            userId,
            toolName,
            toolDescription: '',
            toolPrice: 10,
            toolCategoryId: category.id,
            locationId: location.id,
        },
    });
};
export const createBorrower = (userId: string) =>
    prisma.borrower.create({ data: { userId, firstName: `Karim ${++counter}` } });

export const photo = () =>
    sharp({ create: { width: 1600, height: 900, channels: 3, background: '#ff6a13' } })
        .withExif({ IFD0: { Copyright: 'position-secrete' } })
        .jpeg()
        .toBuffer();
