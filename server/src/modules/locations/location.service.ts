import { conflict, notFound } from '@common/errors/httpException';
import { imageService, StoredImage } from '@common/services/image.service';
import { CreateLocationInput, UpdateLocationInput } from './location.dto';
import { locationRepository } from './location.repository';

type File = Express.Multer.File | undefined;
const FOLDER = 'locations';
const imageFields = (image?: StoredImage) => image && { locationImgUrl: image.url, locationPublicId: image.publicId };

const findOwned = async (id: string, userId: string) => {
    const location = await locationRepository.findById(id, userId);
    if (!location) throw notFound('Emplacement introuvable');
    return location;
};

export const locationService = {
    findAll: locationRepository.findAll,
    findOwned,

    findWithTools: async (id: string, userId: string) => {
        const location = await locationRepository.findWithTools(id, userId);
        if (!location) throw notFound('Emplacement introuvable');
        return location;
    },

    create: (userId: string, data: CreateLocationInput, file: File) =>
        imageService.swap(file, FOLDER, null, (image) =>
            locationRepository.create({ ...data, ...imageFields(image), userId })
        ),

    update: async (id: string, userId: string, data: UpdateLocationInput, file: File) => {
        const current = await findOwned(id, userId);
        return imageService.swap(file, FOLDER, current.locationPublicId, (image) =>
            locationRepository.update(id, userId, { ...data, ...imageFields(image) })
        );
    },

    delete: async (id: string, userId: string) => {
        const location = await findOwned(id, userId);
        if (location._count.tools > 0) throw conflict('Déplace d’abord les outils rangés ici');
        await locationRepository.delete(id, userId);
        await imageService.remove(location.locationPublicId);
    },
};
