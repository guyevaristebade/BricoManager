import { ToolStatus } from '@prisma/client';
import { z } from 'zod';
import { amount, idField, optionalUrl, requiredText } from '@common/utils/fields';

// BORROWED est absent : seul un prêt peut mettre un outil dans cet état.
const status = z.enum(['AVAILABLE', 'RESERVED', 'DAMAGED', 'MAINTENANCE', 'LOST'], { error: 'Statut invalide' });

export const createToolSchema = z.object({
    toolName: requiredText('Nom', 80),
    toolDescription: z.string().trim().max(500, 'Description : 500 caractères maximum').default(''),
    toolStatus: status.default('AVAILABLE'),
    toolCategoryId: idField,
    locationId: idField,
    toolPrice: amount.default(0),
    link: optionalUrl,
});

export const updateToolSchema = z.object({
    toolName: createToolSchema.shape.toolName.optional(),
    toolDescription: createToolSchema.shape.toolDescription.unwrap().optional(),
    toolStatus: status.optional(),
    toolCategoryId: idField.optional(),
    locationId: idField.optional(),
    toolPrice: amount.optional(),
    link: optionalUrl,
});

// Un filtre vide, répété ou inconnu est ignoré.
const filter = z.string().trim().min(1).max(80).optional().catch(undefined);
export const toolQuerySchema = z.object({
    search: filter,
    status: z.enum(ToolStatus).optional().catch(undefined),
    categoryId: filter,
    locationId: filter,
});

export type CreateToolInput = z.infer<typeof createToolSchema>;
export type UpdateToolInput = z.infer<typeof updateToolSchema>;
export type ToolQuery = z.infer<typeof toolQuerySchema>;
