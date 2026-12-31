import { randomUUID } from 'node:crypto';
import { prisma } from '@config/db';
import { badRequest, conflict } from '@common/errors/httpException';
import { imageService, imageUrl } from '@common/services/image.service';
import { RestoreInput } from './backup.dto';

const incomplete = () => badRequest('Cette sauvegarde est incomplète ou abîmée');

// Donne un nouvel identifiant à chaque ligne. Une référence à une ligne absente du fichier est refusée :
// un fichier trafiqué ne peut donc pas s'accrocher aux données de quelqu'un d'autre.
const renumber = (rows: { id: string }[]) => {
    const ids = new Map(rows.map(({ id }) => [id, randomUUID()]));
    return (id: string) => {
        const next = ids.get(id);
        if (!next) throw incomplete();
        return next;
    };
};

export const backupService = {
    // Les photos n'y sont que par leur identifiant : l'app les télécharge une par une, car l'hébergeur
    // limite chaque réponse à 4,5 Mo.
    create: async (userId: string) => {
        const where = { userId };
        // Une seule transaction : la copie est cohérente même si on modifie un outil au même moment.
        const [categories, locations, tools, projects, projectTools, borrowers, loans, loanItems, images] =
            await prisma.$transaction([
                prisma.category.findMany({ where: { tools: { some: where } } }),
                prisma.location.findMany({ where, omit: { userId: true } }),
                prisma.tool.findMany({ where, omit: { userId: true } }),
                prisma.project.findMany({ where, omit: { userId: true } }),
                prisma.projectTool.findMany({ where: { project: where } }),
                prisma.borrower.findMany({ where, omit: { userId: true } }),
                prisma.loan.findMany({ where, omit: { userId: true } }),
                prisma.loanItem.findMany({ where: { loan: where } }),
                prisma.image.findMany({ where, select: { id: true } }),
            ]);
        return {
            format: 'bricomanager',
            version: 1,
            createdAt: new Date(),
            categories,
            locations,
            tools,
            projects,
            projectTools,
            borrowers,
            loans,
            loanItems,
            images: images.map(({ id }) => id),
        };
    },

    // Remplace tout l'atelier de cette personne. En cas d'erreur, rien n'est modifié.
    restore: async (userId: string, backup: RestoreInput) => {
        const location = renumber(backup.locations);
        const tool = renumber(backup.tools);
        const project = renumber(backup.projects);
        const borrower = renumber(backup.borrowers);
        const loan = renumber(backup.loans);

        const photoIds = [...new Set(Object.values(backup.images))];
        const owned = await prisma.image.count({ where: { userId, id: { in: photoIds } } });
        if (owned !== photoIds.length) throw incomplete();
        const photo = (oldId: string | null) => {
            const id = (oldId && backup.images[oldId]) || null;
            return { id, url: id && imageUrl(id) };
        };

        // Les catégories sont communes à tous : on retrouve les mêmes par leur nom, sans rien supprimer.
        const names = backup.categories.map(({ categoryName }) => categoryName);
        const { role } = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { role: true } });
        if (role === 'ADMIN') {
            await prisma.category.createMany({
                data: names.map((categoryName) => ({ categoryName })),
                skipDuplicates: true,
            });
        }
        const existing = await prisma.category.findMany({ where: { categoryName: { in: [...names, 'Autres'] } } });
        const byName = new Map(existing.map(({ id, categoryName }) => [categoryName, id]));
        const nameOf = new Map(backup.categories.map(({ id, categoryName }) => [id, categoryName]));
        const category = (oldId: string) => {
            const name = nameOf.get(oldId);
            if (!name) throw incomplete();
            const id = byName.get(name) ?? byName.get('Autres');
            if (!id) throw conflict(`La catégorie « ${name} » n’existe pas ici`);
            return id;
        };

        const locations = backup.locations.map(({ id, locationPublicId, ...row }) => {
            const image = photo(locationPublicId);
            return { ...row, id: location(id), userId, locationImgUrl: image.url, locationPublicId: image.id };
        });
        const tools = backup.tools.map(({ id, toolPublicId, ...row }) => {
            const image = photo(toolPublicId);
            return {
                ...row,
                id: tool(id),
                userId,
                toolCategoryId: category(row.toolCategoryId),
                locationId: location(row.locationId),
                toolImageUrl: image.url,
                toolPublicId: image.id,
            };
        });
        const projects = backup.projects.map(({ id, projectPublicId, ...row }) => {
            const image = photo(projectPublicId);
            return { ...row, id: project(id), userId, projectImgUrl: image.url, projectPublicId: image.id };
        });
        const projectTools = backup.projectTools.map((row) => ({
            projectId: project(row.projectId),
            toolId: tool(row.toolId),
        }));
        const borrowers = backup.borrowers.map((row) => ({ ...row, id: borrower(row.id), userId }));
        const loans = backup.loans.map((row) => ({
            ...row,
            id: loan(row.id),
            borrowerId: borrower(row.borrowerId),
            userId,
        }));
        const loanItems = backup.loanItems.map((row) => ({
            ...row,
            toolId: tool(row.toolId),
            loanId: loan(row.loanId),
        }));

        const where = { userId };
        await prisma.$transaction([
            prisma.loan.deleteMany({ where }),
            prisma.borrower.deleteMany({ where }),
            prisma.project.deleteMany({ where }),
            prisma.tool.deleteMany({ where }),
            prisma.location.deleteMany({ where }),
            prisma.image.deleteMany({ where: { userId, id: { notIn: photoIds } } }),
            prisma.location.createMany({ data: locations }),
            prisma.tool.createMany({ data: tools }),
            prisma.project.createMany({ data: projects }),
            prisma.projectTool.createMany({ data: projectTools }),
            prisma.borrower.createMany({ data: borrowers }),
            prisma.loan.createMany({ data: loans }),
            prisma.loanItem.createMany({ data: loanItems }),
        ]);
    },

    addImage: (userId: string, file: Express.Multer.File | undefined) => {
        if (!file) throw badRequest('Photo manquante');
        // Les anciennes photos ne partent qu'à la fin de la restauration : les deux séries doivent tenir.
        return imageService.save(userId, file.buffer, 2);
    },
};
