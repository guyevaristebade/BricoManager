import { LoanItemStatus, LoanStatus, ProjectStatus, ToolStatus } from '@prisma/client';
import { z } from 'zod';
import { amount, idField, optionalUrl } from '@common/utils/fields';

const text = z.string().max(5000);
const optional = text.nullable();
const date = z.iso.datetime().transform((value) => new Date(value));
const optionalDate = date.nullable();
const list = <T extends z.ZodRawShape>(shape: T, max: number) => z.array(z.object(shape)).max(max);

// Le fichier vient de l'extérieur : seuls les champs attendus sont gardés, et jamais le propriétaire.
export const restoreSchema = z.object({
    format: z.literal('bricomanager', 'Ce fichier n’est pas une sauvegarde BricoManager'),
    version: z.literal(1, 'Cette sauvegarde vient d’une version plus récente de BricoManager'),
    // Ancien identifiant de chaque photo → identifiant obtenu en la renvoyant
    images: z.record(idField, idField),
    categories: list({ id: idField, categoryName: z.string().trim().min(1).max(100) }, 1000),
    locations: list({ id: idField, locationName: text, locationPublicId: optional }, 1000),
    tools: list(
        {
            id: idField,
            toolName: text,
            toolCategoryId: idField,
            toolDescription: text,
            toolPublicId: optional,
            locationId: idField,
            link: optionalUrl,
            toolStatus: z.enum(ToolStatus),
            nbLoaning: z.int().min(0).max(1_000_000),
            toolPrice: amount,
            createdAt: date,
        },
        5000
    ),
    projects: list(
        {
            id: idField,
            projectName: text,
            projectStatus: z.enum(ProjectStatus),
            projectDescription: text,
            projectPublicId: optional,
            projectProgress: z.int().min(0).max(100),
            projectStartDate: date,
            projectEndDate: optionalDate,
            projectBudget: amount,
            createdAt: date,
        },
        5000
    ),
    projectTools: list({ projectId: idField, toolId: idField }, 50_000),
    borrowers: list(
        {
            id: idField,
            firstName: text,
            lastName: optional,
            address: optional,
            phone: optional,
            email: optional,
            createdAt: date,
        },
        5000
    ),
    loans: list(
        {
            id: idField,
            borrowerId: idField,
            loanStatus: z.enum(LoanStatus),
            loanDate: date,
            dueDate: optionalDate,
            returnDate: optionalDate,
            createdAt: date,
        },
        20_000
    ),
    loanItems: list(
        {
            toolId: idField,
            loanId: idField,
            itemStatus: z.enum(LoanItemStatus),
            loanDate: date,
            returnDate: optionalDate,
            createdAt: date,
        },
        50_000
    ),
});
export type RestoreInput = z.infer<typeof restoreSchema>;
