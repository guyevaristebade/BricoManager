import { defineConfig } from '@playwright/test';
import web from './playwright.config';

// Teste l'app Windows reliée au site. À lancer dans les mêmes conditions que les autres parcours.
export default defineConfig({
    ...web,
    testDir: './e2e-windows',
    timeout: 120_000,
    expect: { timeout: 15_000 },
    projects: undefined,
    // Chaque test ferme l'app lui-même, avant que la trace puisse être lue.
    use: { ...web.use, trace: 'off' },
});
