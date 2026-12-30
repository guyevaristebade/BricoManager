import { conflict, notFound } from '@common/errors/httpException';
import { CreateBorrowerInput, CreateLoanInput, ReturnLoanInput, UpdateBorrowerInput } from './loan.dto';
import { borrowerRepository, loanRepository } from './loan.repository';

const findBorrower = async (id: string, userId: string) => {
    const borrower = await borrowerRepository.findById(id, userId);
    if (!borrower) throw notFound('Personne introuvable');
    return borrower;
};

export const borrowerService = {
    findAll: borrowerRepository.findAll,
    findById: findBorrower,
    create: (userId: string, data: CreateBorrowerInput) => borrowerRepository.create(userId, data),
    update: (id: string, userId: string, data: UpdateBorrowerInput) => borrowerRepository.update(id, userId, data),
    delete: async (id: string, userId: string) => {
        const borrower = await findBorrower(id, userId);
        if (borrower._count.loans > 0) throw conflict('Cette personne a encore des outils à rendre');
        await borrowerRepository.delete(id, userId);
    },
};

export const loanService = {
    findAll: loanRepository.findAll,

    create: async (userId: string, data: CreateLoanInput) => {
        await findBorrower(data.borrowerId, userId);
        const loan = await loanRepository.create(userId, data);
        if (!loan) throw conflict('Un des outils n’est plus disponible');
        return loan;
    },

    return: async (id: string, userId: string, data: ReturnLoanInput) => {
        const loan = await loanRepository.findById(id, userId);
        if (!loan) throw notFound('Prêt introuvable');
        if (loan.loanStatus === 'COMPLETED' || loan.loanStatus === 'CANCELLED')
            throw conflict('Ce prêt est déjà terminé');
        const known = new Set(loan.loanItems.map((item) => item.toolId));
        if (data.items.some((item) => !known.has(item.toolId))) throw notFound('Cet outil ne fait pas partie du prêt');
        return loanRepository.returnItems(id, data);
    },
};
