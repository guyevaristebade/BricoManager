import { Prisma } from '@prisma/client';
import { prisma } from '@config/db';
import { CreateBorrowerInput, CreateLoanInput, ReturnLoanInput, UpdateBorrowerInput } from './loan.dto';

const details = {
    Borrower: { select: { id: true, BorrowerName: true, BorrowerTel: true } },
    items: {
        include: { tool: { select: { id: true, toolName: true, toolImageUrl: true } } },
        orderBy: { tool: { toolName: 'asc' } },
    },
} satisfies Prisma.LoanInclude;

const activeLoans = { _count: { select: { Loan: { where: { loanStatus: 'IN_PROGRESS' } } } } } as const;

export const borrowerRepository = {
    findAll: (userId: string) =>
        prisma.borrower.findMany({ where: { userId }, include: activeLoans, orderBy: { BorrowerName: 'asc' } }),
    findById: (id: string, userId: string) =>
        prisma.borrower.findUnique({ where: { id, userId }, include: activeLoans }),
    create: (userId: string, data: CreateBorrowerInput) => prisma.borrower.create({ data: { ...data, userId } }),
    update: (id: string, userId: string, data: UpdateBorrowerInput) =>
        prisma.borrower.update({ where: { id, userId }, data }),
    delete: (id: string, userId: string) => prisma.borrower.delete({ where: { id, userId } }),
};

export const loanRepository = {
    findAll: (userId: string) =>
        prisma.loan.findMany({ where: { Borrower: { userId } }, include: details, orderBy: { loanDate: 'desc' } }),
    findById: (id: string, userId: string) =>
        prisma.loan.findFirst({ where: { id, Borrower: { userId } }, include: details }),

    // Retourne null si un des outils n'est plus disponible ; rien n'est alors enregistré.
    create: async (userId: string, { borrowerId, toolIds, dueDate }: CreateLoanInput) => {
        class Unavailable extends Error {}
        try {
            return await prisma.$transaction(async (tx) => {
                const { count } = await tx.tool.updateMany({
                    where: { id: { in: toolIds }, userId, toolStatus: 'AVAILABLE' },
                    data: { toolStatus: 'LOANED', nbLoaning: { increment: 1 } },
                });
                if (count !== toolIds.length) throw new Unavailable();
                return tx.loan.create({
                    data: { borrowerId, dueDate, items: { create: toolIds.map((toolId) => ({ toolId })) } },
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
                const { count } = await tx.loanCartItem.updateMany({
                    where: { cartId: id, toolId, itemStatus: 'LOANED' },
                    data: { itemStatus: status, returnDate: now },
                });
                if (count === 1) {
                    await tx.tool.update({
                        where: { id: toolId },
                        data: { toolStatus: status === 'LOST' ? 'LOST' : 'AVAILABLE' },
                    });
                }
            }
            const remaining = await tx.loanCartItem.count({ where: { cartId: id, itemStatus: 'LOANED' } });
            return tx.loan.update({
                where: { id },
                data: remaining === 0 ? { loanStatus: 'RETURNED', returnDate: now } : {},
                include: details,
            });
        }),
};
