import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { addPlace, addTool, open, register } from './helpers';

const checkPage = async (page: Page, name: string) => {
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    const problems = violations.map((v) => `${name} : ${v.id} (${v.nodes.map((node) => node.target).join(' ; ')})`);
    expect(problems).toEqual([]);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow, `${name} déborde en largeur`).toBeLessThanOrEqual(0);
};

test('accessibilité et largeur de toutes les pages', async ({ page }) => {
    for (const path of ['/', '/connexion', '/inscription', '/inconnue']) {
        await page.goto(path);
        await checkPage(page, path);
    }
    await register(page);
    await addPlace(page, 'Garage');
    await addTool(page, 'Perceuse');
    await page.getByRole('navigation').getByRole('link', { name: 'Accueil' }).click();
    await page.getByRole('heading', { name: 'À récupérer' }).waitFor();
    await checkPage(page, 'Accueil');
    for (const name of ['Outils', 'Prêts', 'Projets', 'Lieux', 'Compte']) {
        await open(page, name);
        await checkPage(page, name);
    }
    await open(page, 'Prêts');
    await page.getByRole('button', { name: 'Prêter un outil' }).click();
    await page.getByLabel('Perceuse').waitFor();
    await checkPage(page, 'Fenêtre de prêt');
});

const opacity = (page: Page, selector: string, index = 0) =>
    page
        .locator(selector)
        .nth(index)
        .evaluate((element) => {
            const style = getComputedStyle(element);
            return style.visibility === 'hidden' ? 0 : Number(style.opacity);
        });
const scrollToScene = (page: Page, selector: string, progress: number) =>
    page.locator(selector).evaluate((element, p) => {
        const top = element.getBoundingClientRect().top + scrollY;
        scrollTo(0, top + (element.clientHeight - innerHeight) * p);
    }, progress);

test('le défilement pilote le mur, dans les deux sens', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    expect(await opacity(page, '.tag')).toBe(0);

    await scrollToScene(page, '.wall-scene', 0.55);
    await expect.poll(() => opacity(page, '.tag')).toBe(1);
    await expect.poll(() => opacity(page, '.wall-text', 1)).toBe(1);
    await expect.poll(() => opacity(page, '.wall-text', 0)).toBe(0);

    await scrollToScene(page, '.wall-scene', 1);
    await expect.poll(() => opacity(page, '.tag')).toBe(0);
    await expect.poll(() => opacity(page, '.wall-text', 2)).toBe(1);

    await scrollToScene(page, '.wall-scene', 0);
    await expect.poll(() => opacity(page, '.wall-text', 0)).toBe(1);
});

test('le mètre ruban suit le défilement', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    const pulled = () =>
        page.locator('.measure').evaluate((element) => Number(getComputedStyle(element).getPropertyValue('--pulled')));
    await scrollToScene(page, '.tape-scene', 0.5);
    await expect.poll(pulled).toBeGreaterThan(45);
    expect(await pulled()).toBeLessThan(65);
    await scrollToScene(page, '.tape-scene', 1);
    await expect.poll(pulled).toBe(100);
    await expect.poll(() => opacity(page, '.measure-step', 3)).toBe(1);
});

test('sans animation si la personne les a désactivées', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    for (const text of await page.locator('.wall-text, .measure-step').all()) await expect(text).toBeVisible();
});

test('un script injecté dans la page est bloqué', async ({ page }) => {
    await page.route('/connexion', async (route) => {
        const response = await route.fetch();
        const body = (await response.text()).replace('</body>', '<script>window.pirate = true</script></body>');
        await route.fulfill({ response, body });
    });
    await page.goto('/connexion');
    expect(await page.evaluate(() => 'pirate' in window)).toBe(false);
});
