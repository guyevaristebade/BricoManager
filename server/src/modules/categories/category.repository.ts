import { prisma } from '@config/db';
import { CategoryInput } from './category.dto';

export const categoryRepository = {
    findAll: () => prisma.category.findMany({ orderBy: { categoryName: 'asc' } }),
    findById: (id: string) => prisma.category.findUnique({ where: { id } }),
    create: (data: CategoryInput) => prisma.category.create({ data }),
    update: (id: string, data: CategoryInput) => prisma.category.update({ where: { id }, data }),
    delete: (id: string) => prisma.category.delete({ where: { id } }),
    countTools: (toolCategoryId: string) => prisma.tool.count({ where: { toolCategoryId } }),
};
