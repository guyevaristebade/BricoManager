import { Prisma } from '@prisma/client';
import { prisma } from '@config/db';

const details = {
    tools: {
        select: { tool: { select: { id: true, toolName: true, toolStatus: true } } },
        orderBy: { tool: { toolName: 'asc' } },
    },
} satisfies Prisma.ProjectInclude;

type ProjectRow = Prisma.ProjectGetPayload<{ include: typeof details }>;
const flatten = (project: ProjectRow) => ({ ...project, tools: project.tools.map(({ tool }) => tool) });

export const projectRepository = {
    findAll: async (userId: string) => {
        const projects = await prisma.project.findMany({
            where: { userId },
            include: details,
            orderBy: { projectStartDate: 'desc' },
        });
        return projects.map(flatten);
    },
    findById: async (id: string, userId: string) => {
        const project = await prisma.project.findUnique({ where: { id, userId }, include: details });
        return project && flatten(project);
    },
    create: async (data: Prisma.ProjectUncheckedCreateInput) =>
        flatten(await prisma.project.create({ data, include: details })),
    update: async (id: string, userId: string, data: Prisma.ProjectUncheckedUpdateInput) =>
        flatten(await prisma.project.update({ where: { id, userId }, data, include: details })),
    delete: (id: string, userId: string) => prisma.project.delete({ where: { id, userId } }),

    countOwnedTools: (userId: string, toolIds: string[]) =>
        prisma.tool.count({ where: { userId, id: { in: toolIds } } }),
    replaceTools: (projectId: string, toolIds: string[]) =>
        prisma.$transaction([
            prisma.projectTool.deleteMany({ where: { projectId } }),
            prisma.projectTool.createMany({ data: toolIds.map((toolId) => ({ projectId, toolId })) }),
        ]),
};
