import { Prisma } from '@prisma/client';
import { prisma } from '@config/db';
import { env } from '@config/env';
import { conflict, unauthorized } from '@common/errors/httpException';
import { MAX_IMAGES } from '@common/services/image.service';
import { authService } from '@modules/auth/auth.service';
import { UpdateUserInput } from './user.dto';
import { userRepository } from './user.repository';

export const userService = {
    getMe: async (userId: string) => {
        const user = await userRepository.findPublic(userId);
        if (!user) throw unauthorized();
        return user;
    },

    // La place est celle de toute la base, partagée entre les comptes ; les photos sont celles de cette personne.
    storage: async (userId: string) => {
        const [[size], photos] = await Promise.all([
            prisma.$queryRaw<[{ bytes: bigint }]>`SELECT pg_database_size(current_database()) AS bytes`,
            prisma.image.count({ where: { userId } }),
        ]);
        return {
            usedBytes: Number(size.bytes),
            limitBytes: env.STORAGE_LIMIT_MB ? env.STORAGE_LIMIT_MB * 1024 * 1024 : null,
            photos,
            maxPhotos: MAX_IMAGES,
        };
    },

    updateMe: async (userId: string, { name, email, password }: UpdateUserInput) => {
        if (email) {
            await authService.requirePassword(userId, password!);
            authService.requireAllowed(email);
        }
        try {
            return await userRepository.update(userId, { name, email });
        } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
                throw conflict('Cet e-mail est déjà utilisé');
            }
            throw error;
        }
    },
};
