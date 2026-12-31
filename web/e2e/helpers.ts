import { expect, type Page } from '@playwright/test';

export const PASSWORD = 'Marteau2026';
export const newEmail = () => `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@test.fr`;

export const register = async (page: Page, email = newEmail(), site = '') => {
    await page.goto(`${site}/inscription`);
    await page.getByLabel('Prénom').fill('Guy');
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Mot de passe').fill(PASSWORD);
    await page.getByRole('button', { name: 'Créer mon atelier' }).click();
    await expect(page.getByRole('heading', { name: 'Bonjour Guy' })).toBeVisible();
    return email;
};

export const open = async (page: Page, name: string) => {
    await page.getByRole('navigation').getByRole('link', { name, exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
};

export const addPlace = async (page: Page, name: string) => {
    await open(page, 'Lieux');
    await page.getByRole('button', { name: 'Ajouter un lieu' }).click();
    await page.getByLabel('Nom').fill(name);
    await page.getByRole('button', { name: 'Ajouter le lieu' }).click();
    await expect(page.getByRole('heading', { name })).toBeVisible();
};

export const addTool = async (page: Page, name: string, photo?: string) => {
    await open(page, 'Outils');
    await page.getByRole('button', { name: 'Ajouter un outil' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Nom').fill(name);
    await dialog.getByLabel('Catégorie').selectOption({ index: 1 });
    if (photo) await dialog.getByLabel('Photo').setInputFiles(photo);
    await dialog.getByRole('button', { name: 'Ajouter l’outil' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('listitem').filter({ hasText: name })).toBeVisible();
};
