import { badRequest, notFound } from '@common/errors/httpException';
import { imageService, StoredImage } from '@common/services/image.service';
import { CreateProjectInput, UpdateProjectInput } from './project.dto';
import { projectRepository } from './project.repository';

type File = Express.Multer.File | undefined;
const FOLDER = 'projects';
const imageFields = (image?: StoredImage) => image && { projectImgUrl: image.url, projectPublicId: image.publicId };

const findById = async (id: string, userId: string) => {
    const project = await projectRepository.findById(id, userId);
    if (!project) throw notFound('Projet introuvable');
    return project;
};

const checkDates = (start: Date, end: Date | null | undefined) => {
    if (end && end < start) throw badRequest('La date de fin doit suivre la date de début');
};

// Un projet terminé est toujours à 100 %.
const syncProgress = <T extends { projectStatus?: string; projectProgress?: number }>(data: T): T =>
    data.projectStatus === 'COMPLETED' ? { ...data, projectProgress: 100 } : data;

export const projectService = {
    findAll: projectRepository.findAll,
    findById,

    create: async (userId: string, data: CreateProjectInput, file: File) => {
        checkDates(data.projectStartDate, data.projectEndDate);
        return imageService.swap(file, FOLDER, null, (image) =>
            projectRepository.create({ ...syncProgress(data), ...imageFields(image), userId })
        );
    },

    update: async (id: string, userId: string, data: UpdateProjectInput, file: File) => {
        const current = await findById(id, userId);
        checkDates(
            data.projectStartDate ?? current.projectStartDate,
            data.projectEndDate === undefined ? current.projectEndDate : data.projectEndDate
        );
        const changes = syncProgress({ ...data, projectStatus: data.projectStatus ?? current.projectStatus });
        return imageService.swap(file, FOLDER, current.projectPublicId, (image) =>
            projectRepository.update(id, userId, { ...changes, ...imageFields(image) })
        );
    },

    setTools: async (id: string, userId: string, toolIds: string[]) => {
        await findById(id, userId);
        if ((await projectRepository.countOwnedTools(userId, toolIds)) !== toolIds.length) {
            throw notFound('Un des outils est introuvable');
        }
        await projectRepository.replaceTools(id, toolIds);
        return findById(id, userId);
    },

    delete: async (id: string, userId: string) => {
        const project = await findById(id, userId);
        await projectRepository.delete(id, userId);
        await imageService.remove(project.projectPublicId);
    },
};
