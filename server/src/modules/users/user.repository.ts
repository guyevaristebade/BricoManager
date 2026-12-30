import { prisma } from '@config/db';

const publicFields = { id: true, email: true, name: true, role: true, createdAt: true } as const;

export const userRepository = {
    findPublic: (id: string) => prisma.user.findUnique({ where: { id }, select: publicFields }),
    update: (id: string, data: { name?: string; email?: string }) =>
        prisma.user.update({ where: { id }, data, select: publicFields }),
};
