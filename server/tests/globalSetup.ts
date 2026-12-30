import fs from 'node:fs';
import path from 'node:path';
import { Client } from 'pg';
import type { TestProject } from 'vitest/node';

// Recrée la base de test en rejouant toutes les migrations du projet.
export default async function setup(project: TestProject) {
    const url = new URL(project.config.env.DATABASE_URL!);
    const name = url.pathname.slice(1);
    if (!/^[a-z0-9_]*test[a-z0-9_]*$/.test(name)) {
        throw new Error(`« ${name} » est effacée par les tests : son nom doit contenir « test »`);
    }

    const adminUrl = new URL(url);
    adminUrl.pathname = '/postgres';
    const admin = new Client({ connectionString: adminUrl.href });
    await admin.connect();
    await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await admin.query(`CREATE DATABASE "${name}"`);
    await admin.end();

    const db = new Client({ connectionString: url.href });
    await db.connect();
    const root = path.resolve('prisma/migrations');
    for (const dir of fs.readdirSync(root).sort()) {
        const file = path.join(root, dir, 'migration.sql');
        if (fs.existsSync(file)) await db.query(fs.readFileSync(file, 'utf8'));
    }
    await db.end();
}
