import { Prisma, ToolStatus } from '@prisma/client';
import { prisma } from '@config/db';
import { ToolQuery } from './tool.dto';

// Chaque outil arrive avec sa place et, s'il est prêté, le nom de la personne qui l'a.
const details = {
    category: true,
    location: { select: { id: true, locationName: true } },
    loanItems: {
        where: { itemStatus: 'BORROWED' },
        take: 1,
        select: {
            loan: {
                select: {
                    id: true,
                    loanDate: true,
                    dueDate: true,
                    borrower: { select: { firstName: true, lastName: true } },
                },
            },
        },
    },
} satisfies Prisma.ToolInclude;

type ToolRow = Prisma.ToolGetPayload<{ include: typeof details }>;

const flatten = ({ loanItems, ...tool }: ToolRow) => {
    const loan = loanItems[0]?.loan;
    return {
        ...tool,
        currentLoan: loan
            ? { id: loan.id, loanDate: loan.loanDate, dueDate: loan.dueDate, borrower: loan.borrower }
            : null,
    };
};

export const toolRepository = {
    findAll: async (userId: string, { search, status, categoryId, locationId }: ToolQuery) => {
        const tools = await prisma.tool.findMany({
            where: {
                userId,
                toolStatus: status,
                toolCategoryId: categoryId,
                locationId,
                ...(search && {
                    OR: [
                        { toolName: { contains: search, mode: 'insensitive' } },
                        { toolDescription: { contains: search, mode: 'insensitive' } },
                    ],
                }),
            },
            include: details,
            orderBy: { toolName: 'asc' },
        });
        return tools.map(flatten);
    },

    findById: async (id: string, userId: string) => {
        const tool = await prisma.tool.findUnique({ where: { id, userId }, include: details });
        return tool && flatten(tool);
    },

    create: async (data: Prisma.ToolUncheckedCreateInput) =>
        flatten(await prisma.tool.create({ data, include: details })),

    update: async (id: string, userId: string, data: Prisma.ToolUncheckedUpdateInput) =>
        flatten(await prisma.tool.update({ where: { id, userId }, data, include: details })),

    // Conditions dans la requête : un prêt créé au même instant ne peut pas être écrasé.
    updateStatus: async (id: string, userId: string, toolStatus: ToolStatus) => {
        const { count } = await prisma.tool.updateMany({
            where: { id, userId, toolStatus: { not: 'BORROWED' } },
            data: { toolStatus },
        });
        return count === 1;
    },
    deleteIfHome: async (id: string, userId: string) => {
        const { count } = await prisma.tool.deleteMany({ where: { id, userId, toolStatus: { not: 'BORROWED' } } });
        return count === 1;
    },
};
