import { z } from 'zod';
import { email, idField, idList, optionalDate, optionalText, requiredText } from '@common/utils/fields';

export const createBorrowerSchema = z.object({
    firstName: requiredText('Prénom', 50),
    lastName: optionalText(50),
    phone: optionalText(30),
    email: z.preprocess((value) => (value === '' ? null : value), email.nullish()),
    address: optionalText(200),
});
export const updateBorrowerSchema = createBorrowerSchema.partial();

export const createLoanSchema = z.object({
    borrowerId: idField,
    toolIds: idList.refine((ids) => ids.length > 0, 'Choisis au moins un outil'),
    dueDate: optionalDate,
});

export const returnLoanSchema = z.object({
    items: z
        .array(z.object({ toolId: idField, status: z.enum(['RETURNED', 'LOST']) }))
        .min(1, 'Choisis au moins un outil')
        .max(200),
});

export type CreateBorrowerInput = z.infer<typeof createBorrowerSchema>;
export type UpdateBorrowerInput = z.infer<typeof updateBorrowerSchema>;
export type CreateLoanInput = z.infer<typeof createLoanSchema>;
export type ReturnLoanInput = z.infer<typeof returnLoanSchema>;
