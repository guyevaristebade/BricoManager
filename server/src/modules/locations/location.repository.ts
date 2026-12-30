import { Prisma } from '@prisma/client';
import { prisma } from '@config/db';

const withCount = { _count: { select: { tools: true } } } as const;

export const locationRepository = {
    findAll: (userId: string) =>
        prisma.location.findMany({ where: { userId }, include: withCount, orderBy: { locationName: 'asc' } }),
    findById: (id: string, userId: string) => prisma.location.findUnique({ where: { id, userId }, include: withCount }),
    findWithTools: (id: string, userId: string) =>
        prisma.location.findUnique({ where: { id, userId }, include: { tools: { orderBy: { toolName: 'asc' } } } }),
    create: (data: Prisma.LocationUncheckedCreateInput) => prisma.location.create({ data, include: withCount }),
    update: (id: string, userId: string, data: Prisma.LocationUncheckedUpdateInput) =>
        prisma.location.update({ where: { id, userId }, data, include: withCount }),
    delete: (id: string, userId: string) => prisma.location.delete({ where: { id, userId } }),
};
