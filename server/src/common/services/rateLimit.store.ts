import { Options, Store } from 'express-rate-limit';
import { prisma } from '@config/db';

export class DatabaseStore implements Store {
    private windowMs = 0;

    constructor(public readonly prefix: string) {}

    init({ windowMs }: Options) {
        this.windowMs = windowMs;
    }

    // Une seule requête SQL : deux tentatives simultanées sont bien comptées deux fois.
    async increment(key: string) {
        const now = Date.now();
        const resetAt = now + this.windowMs;
        const [row] = await prisma.$queryRaw<{ hits: number; resetAt: bigint }[]>`
            INSERT INTO "RateLimit" AS r ("key", "hits", "resetAt") VALUES (${this.prefix + key}, 1, ${resetAt})
            ON CONFLICT ("key") DO UPDATE SET
                "hits" = CASE WHEN r."resetAt" <= ${now} THEN 1 ELSE r."hits" + 1 END,
                "resetAt" = CASE WHEN r."resetAt" <= ${now} THEN ${resetAt} ELSE r."resetAt" END
            RETURNING "hits", "resetAt"`;
        // Ménage occasionnel des compteurs expirés
        if (Math.random() < 0.02) await prisma.rateLimit.deleteMany({ where: { resetAt: { lte: now } } });
        return { totalHits: row!.hits, resetTime: new Date(Number(row!.resetAt)) };
    }

    async decrement(key: string) {
        await prisma.rateLimit.updateMany({
            where: { key: this.prefix + key, hits: { gt: 0 } },
            data: { hits: { decrement: 1 } },
        });
    }

    async resetKey(key: string) {
        await prisma.rateLimit.deleteMany({ where: { key: this.prefix + key } });
    }
}
