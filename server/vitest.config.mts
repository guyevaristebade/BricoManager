import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const src = (path: string) => fileURLToPath(new URL(`./src/${path}`, import.meta.url));
const databaseUrl = process.env.TEST_DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5432/bricomanager_test';

export default defineConfig({
    resolve: { alias: { '@config': src('config'), '@common': src('common'), '@modules': src('modules') } },
    test: {
        globalSetup: './tests/globalSetup.ts',
        setupFiles: './tests/setup.ts',
        // Une seule base de test, vidée avant chaque test
        fileParallelism: false,
        env: {
            NODE_ENV: 'test',
            DATABASE_URL: databaseUrl,
            ACCESS_TOKEN_SECRET: 'secret-de-test-de-plus-de-32-caracteres',
            UPLOAD_DIR: path.join(os.tmpdir(), 'bricomanager-test-uploads'),
            TRUST_PROXY: '1',
            RATE_LIMIT: '100000',
            AUTH_RATE_LIMIT: '5',
            CLOUDINARY_CLOUD_NAME: '',
            CLOUDINARY_API_KEY: '',
            CLOUDINARY_API_SECRET: '',
        },
        coverage: {
            include: ['src/**/*.ts'],
            exclude: ['src/server.ts', 'src/**/*.d.ts'],
            reporter: ['text', 'json-summary'],
        },
    },
});
