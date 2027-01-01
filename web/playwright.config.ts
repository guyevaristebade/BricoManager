import { defineConfig, devices } from '@playwright/test';

const databaseUrl = process.env.E2E_DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5432/bricomanager_e2e';
const launchOptions = { executablePath: process.env.CHROMIUM_PATH };

// À lancer après « npm run build » dans server/ et web/, avec une base migrée et ses catégories.
export default defineConfig({
    testDir: './e2e',
    workers: 1,
    reporter: [['list']],
    use: { baseURL: 'http://localhost:3000', locale: 'fr-FR', trace: 'retain-on-failure', launchOptions },
    projects: [
        { name: 'ordinateur', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, launchOptions } },
        { name: 'mobile', use: { ...devices['Pixel 7'], launchOptions } },
    ],
    webServer: [
        {
            command: 'node dist/server.js',
            cwd: '../server',
            url: 'http://localhost:3001/api/v1/health',
            env: {
                NODE_ENV: 'production',
                PORT: '3001',
                TRUST_PROXY: '1',
                RATE_LIMIT: '100000',
                STORAGE_LIMIT_MB: '1024',
                DATABASE_URL: databaseUrl,
                ACCESS_TOKEN_SECRET: 'secret-de-test-de-plus-de-32-caracteres',
            },
        },
        { command: 'npm start', url: 'http://localhost:3000' },
    ],
});
