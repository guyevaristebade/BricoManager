import { prisma } from '@config/db';
import { RegisterInput } from './auth.dto';

export const authRepository = {
    findByEmail: (email: string) => prisma.user.findUnique({ where: { email } }),
    findById: (id: string) => prisma.user.findUnique({ where: { id } }),

    // Renvoie null si le nombre maximum de comptes est atteint.
    createUser: (data: RegisterInput, max?: number) =>
        prisma.$transaction(async (tx) => {
            if (max) {
                // Une inscription à la fois : sinon, deux personnes pourraient prendre la dernière place ensemble.
                await tx.$executeRaw`SELECT pg_advisory_xact_lock(20270101)`;
                if ((await tx.user.count()) >= max) return null;
            }
            return tx.user.create({ data: { ...data, profile: { create: {} } } });
        }),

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

    // Tout le reste (outils, photos, prêts…) est supprimé en cascade par la base.
    deleteUser: (userId: string) => prisma.user.delete({ where: { id: userId } }),
};
