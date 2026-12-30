import { z } from 'zod';
import { amount, dateField, idList, optionalDate, requiredText } from '@common/utils/fields';

const status = z.enum(['PLANNED', 'IN_PROGRESS', 'COMPLETED'], { error: 'Statut invalide' });
const progress = z.coerce.number('Avancement invalide').int().min(0).max(100, 'L’avancement va de 0 à 100');

export const createProjectSchema = z.object({
    projectName: requiredText('Nom', 100),
    projectDescription: z.string().trim().max(1000, 'Description : 1000 caractères maximum').default(''),
    projectStatus: status.default('PLANNED'),
    projectStartDate: dateField,
    projectEndDate: optionalDate,
    projectBudget: amount.default(0),
    projectProgress: progress.default(0),
});

export const updateProjectSchema = z.object({
    projectName: createProjectSchema.shape.projectName.optional(),
    projectDescription: createProjectSchema.shape.projectDescription.unwrap().optional(),
    projectStatus: status.optional(),
    projectStartDate: dateField.optional(),
    projectEndDate: optionalDate,
    projectBudget: amount.optional(),
    projectProgress: progress.optional(),
});

export const projectToolsSchema = z.object({ toolIds: idList });

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
