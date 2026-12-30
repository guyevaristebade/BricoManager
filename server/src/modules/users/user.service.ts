import { Prisma } from '@prisma/client';
import { conflict, unauthorized } from '@common/errors/httpException';
import { authService } from '@modules/auth/auth.service';
import { UpdateUserInput } from './user.dto';
import { userRepository } from './user.repository';

export const userService = {
    getMe: async (userId: string) => {
        const user = await userRepository.findPublic(userId);
        if (!user) throw unauthorized();
        return user;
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
