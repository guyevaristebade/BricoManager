import { LoanStatus, Prisma } from '@prisma/client';
import { prisma } from '@config/db';
import { CreateBorrowerInput, CreateLoanInput, ReturnLoanInput, UpdateBorrowerInput } from './loan.dto';

// Un prêt reste ouvert tant qu'il manque un outil.
const ACTIVE: LoanStatus[] = ['IN_PROGRESS', 'PARTIALLY_RETURNED'];

const details = {
    borrower: { select: { id: true, firstName: true, lastName: true, phone: true } },
    loanItems: {
        include: { tool: { select: { id: true, toolName: true, toolImageUrl: true } } },
        orderBy: { tool: { toolName: 'asc' } },
    },
} satisfies Prisma.LoanInclude;

const activeLoans = { _count: { select: { loans: { where: { loanStatus: { in: ACTIVE } } } } } } as const;

export const borrowerRepository = {
    findAll: (userId: string) =>
        prisma.borrower.findMany({
            where: { userId },
            include: activeLoans,
            orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
        }),
    findById: (id: string, userId: string) =>
        prisma.borrower.findUnique({ where: { id, userId }, include: activeLoans }),
    create: (userId: string, data: CreateBorrowerInput) => prisma.borrower.create({ data: { ...data, userId } }),
    update: (id: string, userId: string, data: UpdateBorrowerInput) =>
        prisma.borrower.update({ where: { id, userId }, data }),
    delete: (id: string, userId: string) => prisma.borrower.delete({ where: { id, userId } }),
};

export const loanRepository = {
    findAll: (userId: string) =>
        prisma.loan.findMany({ where: { userId }, include: details, orderBy: { loanDate: 'desc' } }),
    findById: (id: string, userId: string) => prisma.loan.findUnique({ where: { id, userId }, include: details }),

    // Retourne null si un des outils n'est plus disponible ; rien n'est alors enregistré.
    create: async (userId: string, { borrowerId, toolIds, dueDate }: CreateLoanInput) => {
        class Unavailable extends Error {}
        try {
            return await prisma.$transaction(async (tx) => {
                const { count } = await tx.tool.updateMany({
                    where: { id: { in: toolIds }, userId, toolStatus: 'AVAILABLE' },
                    data: { toolStatus: 'BORROWED', nbLoaning: { increment: 1 } },
                });
                if (count !== toolIds.length) throw new Unavailable();
                return tx.loan.create({
                    data: { userId, borrowerId, dueDate, loanItems: { create: toolIds.map((toolId) => ({ toolId })) } },
                    include: details,
                });
            });
        } catch (error) {
            if (error instanceof Unavailable) return null;
            throw error;
        }
    },

    returnItems: (id: string, { items }: ReturnLoanInput) =>
        prisma.$transaction(async (tx) => {
            // Verrouille le prêt : deux retours simultanés passent l'un après l'autre.
            await tx.$queryRaw`SELECT "id" FROM "Loan" WHERE "id" = ${id} FOR UPDATE`;
            const now = new Date();
            for (const { toolId, status } of items) {
                const { count } = await tx.loanItem.updateMany({
                    where: { loanId: id, toolId, itemStatus: 'BORROWED' },
                    data: { itemStatus: status, returnDate: now },
                });
                if (count === 1) {
                    await tx.tool.update({
                        where: { id: toolId },
                        data: { toolStatus: status === 'LOST' ? 'LOST' : 'AVAILABLE' },
                    });
                }
            }
            const remaining = await tx.loanItem.count({ where: { loanId: id, itemStatus: 'BORROWED' } });
            return tx.loan.update({
                where: { id },
                data:
                    remaining === 0
                        ? { loanStatus: 'COMPLETED', returnDate: now }
                        : { loanStatus: 'PARTIALLY_RETURNED' },
                include: details,
            });
        }),
};
