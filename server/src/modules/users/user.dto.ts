import { z } from 'zod';
import { email, requiredText } from '@common/utils/fields';

// Le rôle et le mot de passe n'apparaissent pas ici : cette route ne peut pas les modifier.
export const updateUserSchema = z
    .object({
        name: requiredText('Nom', 50).optional(),
        email: email.optional(),
        password: z.string().max(200).optional(),
    })
    .refine((data) => data.name || data.email, 'Rien à modifier')
    .refine((data) => !data.email || data.password, {
        path: ['password'],
        message: 'Ton mot de passe est nécessaire pour changer d’e-mail',
    });

export type UpdateUserInput = z.infer<typeof updateUserSchema>;
