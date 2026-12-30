import { prisma } from '@config/db';
import { RegisterInput } from './auth.dto';

export const authRepository = {
    findByEmail: (email: string) => prisma.user.findUnique({ where: { email } }),
    findById: (id: string) => prisma.user.findUnique({ where: { id } }),

    createUser: (data: RegisterInput) => prisma.user.create({ data: { ...data, profile: { create: {} } } }),

    openSession: (userId: string, tokenHash: string, expiresAt: Date) =>
        prisma.$transaction([
            prisma.session.deleteMany({ where: { userId, expiresAt: { lt: new Date() } } }),
            prisma.session.create({ data: { userId, tokenHash, expiresAt } }),
            prisma.user.update({ where: { id: userId }, data: { loginAt: new Date() } }),
        ]),

    findSession: (hash: string) =>
        prisma.session.findFirst({ where: { OR: [{ tokenHash: hash }, { previousHash: hash }] } }),

    // La condition sur tokenHash empêche deux requêtes simultanées de renouveler le même jeton.
    rotateSession: async (id: string, currentHash: string, nextHash: string, expiresAt: Date) => {
        const { count } = await prisma.session.updateMany({
            where: { id, tokenHash: currentHash },
            data: { tokenHash: nextHash, previousHash: currentHash, rotatedAt: new Date(), expiresAt },
        });
        return count === 1;
    },

    closeSession: (hash: string) =>
        prisma.session.deleteMany({ where: { OR: [{ tokenHash: hash }, { previousHash: hash }] } }),
    closeAllSessions: (userId: string) => prisma.session.deleteMany({ where: { userId } }),

    changePassword: (userId: string, password: string) =>
        prisma.$transaction([
            prisma.user.update({ where: { id: userId }, data: { password } }),
            prisma.session.deleteMany({ where: { userId } }),
        ]),

    listImages: async (userId: string) => {
        const [tools, projects, locations] = await Promise.all([
            prisma.tool.findMany({ where: { userId }, select: { toolPublicId: true } }),
            prisma.project.findMany({ where: { userId }, select: { projectPublicId: true } }),
            prisma.location.findMany({ where: { userId }, select: { locationPublicId: true } }),
        ]);
        return [
            ...tools.map((tool) => tool.toolPublicId),
            ...projects.map((project) => project.projectPublicId),
            ...locations.map((location) => location.locationPublicId),
        ];
    },

    // Les outils d'abord : ils empêchent la suppression de leur emplacement.
    deleteUser: (userId: string) =>
        prisma.$transaction([
            prisma.tool.deleteMany({ where: { userId } }),
            prisma.user.delete({ where: { id: userId } }),
        ]),
};
