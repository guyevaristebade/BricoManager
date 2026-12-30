import { conflict, notFound } from '@common/errors/httpException';
import { imageService, StoredImage } from '@common/services/image.service';
import { categoryService } from '@modules/categories/category.service';
import { locationService } from '@modules/locations/location.service';
import { CreateToolInput, ToolQuery, UpdateToolInput } from './tool.dto';
import { toolRepository } from './tool.repository';

type File = Express.Multer.File | undefined;
const FOLDER = 'tools';
const imageFields = (image?: StoredImage) => image && { toolImageUrl: image.url, toolPublicId: image.publicId };

const findById = async (id: string, userId: string) => {
    const tool = await toolRepository.findById(id, userId);
    if (!tool) throw notFound('Outil introuvable');
    return tool;
};

// Empêche de ranger un outil dans l'emplacement de quelqu'un d'autre.
const checkRelations = async (userId: string, data: UpdateToolInput) => {
    if (data.locationId) await locationService.findOwned(data.locationId, userId);
    if (data.toolCategoryId) await categoryService.findById(data.toolCategoryId);
};

export const toolService = {
    findAll: (userId: string, query: ToolQuery) => toolRepository.findAll(userId, query),
    findById,

    create: async (userId: string, data: CreateToolInput, file: File) => {
        await checkRelations(userId, data);
        return imageService.swap(file, FOLDER, null, (image) =>
            toolRepository.create({ ...data, ...imageFields(image), userId })
        );
    },

    update: async (id: string, userId: string, { toolStatus, ...data }: UpdateToolInput, file: File) => {
        const current = await findById(id, userId);
        await checkRelations(userId, data);
        if (toolStatus && !(await toolRepository.updateStatus(id, userId, toolStatus))) {
            throw conflict('Cet outil est prêté : enregistre d’abord son retour');
        }
        return imageService.swap(file, FOLDER, current.toolPublicId, (image) =>
            toolRepository.update(id, userId, { ...data, ...imageFields(image) })
        );
    },

    delete: async (id: string, userId: string) => {
        const tool = await findById(id, userId);
        if (!(await toolRepository.deleteIfHome(id, userId))) {
            throw conflict('Cet outil est prêté : enregistre d’abord son retour');
        }
        await imageService.remove(tool.toolPublicId);
    },
};
