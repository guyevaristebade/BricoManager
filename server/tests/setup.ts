import { afterAll, beforeEach } from 'vitest';
import { prisma } from '@config/db';

beforeEach(async () => {
    await prisma.$executeRaw`TRUNCATE "User", "Category" RESTART IDENTITY CASCADE`;
});
afterAll(() => prisma.$disconnect());
