import { conflict, notFound } from '@common/errors/httpException';
import { CategoryInput } from './category.dto';
import { categoryRepository } from './category.repository';

export const categoryService = {
    findAll: categoryRepository.findAll,
    create: (data: CategoryInput) => categoryRepository.create(data),
    update: (id: string, data: CategoryInput) => categoryRepository.update(id, data),

    findById: async (id: string) => {
        const category = await categoryRepository.findById(id);
        if (!category) throw notFound('Catégorie introuvable');
        return category;
    },

    delete: async (id: string) => {
        if ((await categoryRepository.countTools(id)) > 0) throw conflict('Des outils utilisent cette catégorie');
        await categoryRepository.delete(id);
    },
};
