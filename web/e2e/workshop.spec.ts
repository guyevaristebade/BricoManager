import { expect, test } from '@playwright/test';
import { addPlace, addTool, newEmail, open, PASSWORD, register } from './helpers';

let errors: string[];
test.beforeEach(({ page }) => {
    errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
        // Un visiteur sans session reçoit un 401 attendu
        if (message.type() === 'error' && !/40\d/.test(message.text())) errors.push(message.text());
    });
});
test.afterEach(() => expect(errors).toEqual([]));

test('ranger, prêter puis récupérer un outil', async ({ page }) => {
    await register(page);
    await expect(page.getByText('Ton mur est vide')).toBeVisible();
    await addPlace(page, 'Garage');
    await addTool(page, 'Perceuse Bosch', '../server/assets/tools/Perceuse-visseuse-sans-fil.webp');
    await addTool(page, 'Marteau');

    const photo = page.locator('.tool-tile img');
    await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);

    await open(page, 'Prêts');
    await page.getByRole('button', { name: 'Prêter un outil' }).click();
    await page.getByLabel('Perceuse Bosch').check();
    await page.getByLabel('Prénom').fill('Karim');
    await page.getByLabel('À rendre le (facultatif)').fill('2020-01-01');
    await page.getByRole('button', { name: 'Enregistrer le prêt' }).click();
    await expect(page.getByRole('heading', { name: 'Karim' })).toBeVisible();
    await expect(page.getByText(/En retard de/)).toBeVisible();

    await open(page, 'Outils');
    await expect(page.getByText('Chez Karim')).toBeVisible();

    await open(page, 'Prêts');
    await page.getByRole('button', { name: 'Rendu : Perceuse Bosch' }).click();
    await expect(page.getByText('Tous tes outils sont là')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Historique' })).toBeVisible();
    await open(page, 'Outils');
    await expect(page.getByText('Chez Karim')).toHaveCount(0);
});

test('chercher, modifier et supprimer un outil', async ({ page }) => {
    await register(page);
    await addPlace(page, 'Cave');
    await addTool(page, 'Scie');
    await addTool(page, 'Marteau');

    await page.getByLabel('Chercher un outil').fill('sci');
    await expect(page.locator('.tool-tile')).toHaveCount(1);
    await page.getByLabel('Chercher un outil').fill('zzz');
    await expect(page.getByText('Aucun outil trouvé')).toBeVisible();
    await page.getByLabel('Chercher un outil').fill('');
    await expect(page.locator('.tool-tile')).toHaveCount(2);

    await page.getByRole('button', { name: /^Scie/ }).click();
    await page.getByRole('button', { name: 'Modifier' }).click();
    await page.getByLabel('Nom').fill('Scie circulaire');
    await page.getByLabel('Prix en euros').fill('49,90');
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await page.getByRole('button', { name: /^Scie circulaire/ }).click();
    await expect(page.getByText(/49,90/)).toBeVisible();

    await page.getByRole('button', { name: 'Supprimer' }).click();
    await page.getByRole('button', { name: 'Supprimer l’outil' }).click();
    await expect(page.locator('.tool-tile')).toHaveCount(1);
    await page.reload();
    await expect(page.locator('.tool-tile')).toHaveCount(1);
});

test('suivre un projet jusqu’au bout', async ({ page }) => {
    await register(page);
    await addPlace(page, 'Garage');
    await addTool(page, 'Marteau');
    await open(page, 'Projets');
    await page.getByRole('button', { name: 'Créer un projet' }).click();
    await page.getByLabel('Nom').fill('Terrasse');
    await page.getByLabel('Début').fill('2026-04-10');
    await page.getByLabel('Fin (facultatif)').fill('2026-04-01');
    await page.getByRole('button', { name: 'Créer le projet' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'La date de fin' })).toBeVisible();
    await page.getByLabel('Fin (facultatif)').fill('2026-05-01');
    await page.getByRole('button', { name: 'Créer le projet' }).click();

    await page.getByRole('button', { name: /Choisir les outils/ }).click();
    await page.getByLabel('Marteau').check();
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page.getByText('Outils : Marteau')).toBeVisible();

    await page.getByRole('button', { name: /^Modifier/ }).click();
    await page.getByLabel('État').selectOption('COMPLETED');
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
});

test('la session survit au rechargement et s’arrête à la déconnexion', async ({ page }) => {
    const email = await register(page);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Bonjour Guy' })).toBeVisible();
    const stored = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage, document.cookie]));
    expect(stored).not.toContain('eyJ');
    expect(stored).not.toContain('refresh_token');

    await open(page, 'Compte');
    await page.getByRole('button', { name: 'Se déconnecter' }).click();
    await expect(page).toHaveURL(/connexion/);
    await page.goto('/app/outils');
    await expect(page).toHaveURL(/connexion/);

    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Mot de passe').fill('Mauvais12345');
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page.getByText('E-mail ou mot de passe incorrect')).toBeVisible();
    await page.getByLabel('Mot de passe').fill(PASSWORD);
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page.getByRole('heading', { name: 'Bonjour Guy' })).toBeVisible();
});

test('les erreurs d’inscription s’affichent sous le bon champ', async ({ page }) => {
    await page.goto('/inscription');
    await page.getByLabel('Prénom').fill('Guy');
    await page.getByLabel('E-mail').fill(newEmail());
    await page.getByLabel('Mot de passe').fill('court');
    await page.getByRole('button', { name: 'Créer mon atelier' }).click();
    await expect(page.getByText('Le mot de passe doit faire au moins 10 caractères')).toBeVisible();
    await expect(page.getByLabel('Mot de passe')).toBeFocused();
});

test('changer de mot de passe puis supprimer son compte', async ({ page }) => {
    await register(page);
    await open(page, 'Compte');
    await page.getByLabel('Mot de passe actuel').fill(PASSWORD);
    await page.getByLabel('Nouveau mot de passe').fill('Tournevis2027');
    await page.getByRole('button', { name: 'Changer le mot de passe' }).click();
    await expect(page.getByText(/Mot de passe changé/)).toBeVisible();
    await page.getByRole('button', { name: 'Supprimer mon compte' }).click();
    await page.getByRole('dialog').getByLabel('Mot de passe').fill('Tournevis2027');
    await page.getByRole('button', { name: 'Tout supprimer' }).click();
    await expect(page).toHaveURL(/connexion/);
});

test('une photo de téléphone de plus de 5 Mo est réduite avant l’envoi', async ({ page }) => {
    await register(page);
    await addPlace(page, 'Garage');
    // Grande image très détaillée, fabriquée dans le navigateur
    const base64 = await page.evaluate(() => {
        const canvas = document.createElement('canvas');
        canvas.width = 2400;
        canvas.height = 1800;
        const context = canvas.getContext('2d')!;
        const pixels = context.createImageData(2400, 1800);
        for (let i = 0; i < pixels.data.length; i++) pixels.data[i] = i % 4 === 3 ? 255 : Math.random() * 255;
        context.putImageData(pixels, 0, 0);
        return canvas.toDataURL('image/png').split(',')[1]!;
    });
    const buffer = Buffer.from(base64, 'base64');
    expect(buffer.length).toBeGreaterThan(5 * 1024 * 1024);

    await open(page, 'Outils');
    await page.getByRole('button', { name: 'Ajouter un outil' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Nom').fill('Ponceuse');
    await dialog.getByLabel('Catégorie').selectOption({ index: 1 });
    await dialog.getByLabel('Photo').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer });
    const sent = page.waitForRequest((request) => request.url().endsWith('/tools') && request.method() === 'POST');
    await dialog.getByRole('button', { name: 'Ajouter l’outil' }).click();
    const { requestBodySize } = await (await sent).sizes();
    expect(requestBodySize).toBeLessThan(4 * 1024 * 1024);
    await expect(page.locator('.tool-tile img')).toBeVisible();
});

test('télécharger une copie puis la récupérer', async ({ page }) => {
    await register(page);
    await addPlace(page, 'Garage');
    await addTool(page, 'Perceuse', '../server/assets/tools/Perceuse-visseuse-sans-fil.webp');
    await open(page, 'Compte');
    const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('button', { name: 'Télécharger une copie' }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^BricoManager \d{4}-\d{2}-\d{2}\.bricomanager$/);
    const file = await download.path();

    await addTool(page, 'Ajouté après');
    await open(page, 'Compte');
    await page.getByLabel('Récupérer une copie').setInputFiles(file);
    await page.getByRole('button', { name: 'Remplacer' }).click();
    await expect(page.getByText('Copie récupérée')).toBeVisible();
    await open(page, 'Outils');
    await expect(page.locator('.tool-tile')).toHaveCount(1);
    const photo = page.locator('.tool-tile img');
    await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
});

test('sur une connexion lente, le formulaire attend la liste des lieux', async ({ page }) => {
    await register(page);
    await addPlace(page, 'Garage');
    await page.route('**/api/v1/locations', async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        await route.continue();
    });
    await addTool(page, 'Marteau');
    await expect(page.getByRole('listitem').filter({ hasText: 'Garage' })).toBeVisible();
});
