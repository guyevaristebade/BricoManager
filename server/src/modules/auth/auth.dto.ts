import { z } from 'zod';
import { email, newPassword, requiredText } from '@common/utils/fields';

const password = z.string({ error: 'Mot de passe obligatoire' }).min(1, 'Mot de passe obligatoire').max(200);

export const registerSchema = z.object({
    email: email.refine((value) => !value.endsWith('@yopmail.com'), 'Les adresses jetables ne sont pas acceptées'),
    name: requiredText('Nom', 50),
    password: newPassword,
});
export const loginSchema = z.object({ email, password });
export const changePasswordSchema = z.object({ currentPassword: password, newPassword });
export const deleteAccountSchema = z.object({ password });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
