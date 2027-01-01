import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { chromium, devices, expect, test, type Browser, type Page } from '@playwright/test';
import { addPlace, addTool, newEmail, open, PASSWORD, register } from '../e2e/helpers';

const SITE = 'http://localhost:3000';
const PHOTO = path.resolve('../server/assets/tools/Perceuse-visseuse-sans-fil.webp');
// APP_EXE : l'app installée. Sinon, le code source de desktop/.
const desktop = path.resolve('../desktop');
const exe: string = process.env.APP_EXE ?? require(path.join(desktop, 'node_modules/electron'));
const args = process.env.APP_EXE ? [] : [desktop, ...(process.platform === 'linux' ? ['--no-sandbox'] : [])];

let dir: string;
let running: ChildProcess[];
let browser: Browser | undefined;
let port = 9400;

// Lance la vraie app et s'y connecte comme le ferait l'outil de débogage de Chrome.
const start = async (site = SITE): Promise<Page> => {
    port += 1;
    const child = spawn(exe, [...args, `--remote-debugging-port=${port}`], {
        env: { ...process.env, BRICOMANAGER_TEST_URL: site, BRICOMANAGER_TEST_DIR: dir },
        stdio: 'ignore',
    });
    running.push(child);
    await expect(async () => {
        browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
        expect(browser.contexts()[0]!.pages()[0]!.url()).not.toContain('ouverture.html');
    }).toPass({ timeout: 60_000 });
    return browser!.contexts()[0]!.pages()[0]!;
};
const exited = (child: ChildProcess) =>
    child.exitCode !== null || child.signalCode !== null || new Promise((done) => child.once('exit', done));
const quit = async (page: Page) => {
    const child = running.at(-1)!;
    await page.close();
    await exited(child);
};
const copies = () => {
    const folder = path.join(dir, 'documents', 'BricoManager');
    return fs.existsSync(folder) ? fs.readdirSync(folder).map((name) => path.join(folder, name)) : [];
};

test.beforeEach(() => {
    // Un nom d'utilisateur Windows contient souvent des espaces et des accents.
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'Tonton Gérard '));
    fs.mkdirSync(path.join(dir, 'documents'));
    running = [];
});
test.afterEach(async () => {
    // Fermer la fenêtre arrête l'app ; la forcer laisserait ses processus écrire encore un instant.
    await browser
        ?.contexts()[0]
        ?.pages()[0]
        ?.close()
        .catch(() => {});
    for (const child of running) {
        const timer = setTimeout(() => child.kill('SIGKILL'), 10_000);
        await exited(child);
        clearTimeout(timer);
    }
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

test('le PC et le téléphone voient les mêmes outils', async ({ browser: chrome }) => {
    const pc = await start();
    await expect(pc.getByRole('button', { name: 'Se connecter' })).toBeVisible();
    const email = await register(pc, newEmail(), SITE);
    await addPlace(pc, 'Garage');
    await addTool(pc, 'Perceuse', PHOTO);

    const context = await chrome.newContext({ ...devices['Pixel 7'], baseURL: SITE, locale: 'fr-FR' });
    const phone = await context.newPage();
    await phone.goto('/connexion');
    await phone.getByLabel('E-mail').fill(email);
    await phone.getByLabel('Mot de passe').fill(PASSWORD);
    await phone.getByRole('button', { name: 'Se connecter' }).click();
    await expect(phone.getByRole('heading', { name: 'Bonjour Guy' })).toBeVisible();
    await open(phone, 'Outils');
    await expect(phone.getByRole('listitem').filter({ hasText: 'Perceuse' })).toBeVisible();

    // Du téléphone vers le PC, sans rien recharger : il suffit de revenir sur la fenêtre.
    await addTool(phone, 'Marteau');
    await pc.waitForTimeout(3100);
    await pc.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect(pc.getByRole('listitem').filter({ hasText: 'Marteau' })).toBeVisible();
    await context.close();

    // Fermer puis rouvrir l'app : toujours connecté.
    await quit(pc);
    const again = await start();
    await expect(again.getByRole('heading', { name: 'Bonjour Guy' })).toBeVisible();
});

test('garde une copie par jour, qui permet de tout retrouver', async () => {
    const pc = await start();
    await register(pc, newEmail(), SITE);
    expect(copies()).toEqual([]);
    await addPlace(pc, 'Garage');
    await addTool(pc, 'Perceuse', PHOTO);
    await pc.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect.poll(copies).toHaveLength(1);
    const [copy] = copies();
    expect(path.basename(copy!)).toMatch(/^BricoManager Guy \d{4}-\d{2}-\d{2}\.bricomanager$/);

    await pc.getByRole('listitem').filter({ hasText: 'Perceuse' }).getByRole('button').first().click();
    await pc.getByRole('button', { name: 'Supprimer' }).click();
    await pc.getByRole('button', { name: 'Supprimer l’outil' }).click();
    await expect(pc.getByText('Outil supprimé')).toBeVisible();

    await open(pc, 'Compte');
    await expect(pc.getByText('Une copie est gardée chaque jour sur cet ordinateur')).toBeVisible();
    await pc.getByLabel('Récupérer une copie').setInputFiles(copy!);
    await pc.getByRole('button', { name: 'Remplacer' }).click();
    await expect(pc.getByText('Copie récupérée')).toBeVisible();

    await open(pc, 'Outils');
    const photo = pc.locator('.tool-tile img');
    await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
});

test('explique une coupure internet et repart quand elle est finie', async () => {
    const url = 'http://localhost:3055';
    const pc = await start(url);
    await expect(pc.getByRole('heading', { name: 'Pas de connexion' })).toBeVisible();
    const server = http.createServer((_req, res) => res.end('<h1>De retour</h1>')).listen(3055);
    await pc.getByRole('link', { name: 'Réessayer' }).click();
    await expect(pc.getByRole('heading', { name: 'De retour' })).toBeVisible();
    server.closeAllConnections();
    server.close();
});

test('la page ne peut ni quitter le site, ni atteindre le reste du PC', async () => {
    const pc = await start();
    await expect(pc.getByRole('button', { name: 'Se connecter' })).toBeVisible();
    expect(await pc.evaluate(() => typeof (globalThis as any).require)).toBe('undefined');
    expect(await pc.evaluate(() => Object.keys((window as any).bricomanager))).toEqual([
        'needsBackup',
        'saveBackup',
        'openBackups',
    ]);
    // Un prénom piégé ne sort pas du dossier des copies.
    await pc.evaluate(() =>
        (window as any).bricomanager.saveBackup('../../ailleurs', new Uint8Array([0x1f, 0x8b]).buffer)
    );
    expect(copies()).toHaveLength(1);
    await expect(
        pc.evaluate(() => (window as any).bricomanager.saveBackup('x', new TextEncoder().encode('MZ').buffer))
    ).rejects.toThrow();
    await pc.evaluate(() => (location.href = 'file:///etc/passwd')).catch(() => {});
    await pc.waitForTimeout(500);
    expect(pc.url()).toContain(SITE);
});

test('un deuxième clic sur l’icône ne lance pas une deuxième app', async () => {
    await start();
    const second = spawn(exe, args, {
        env: { ...process.env, BRICOMANAGER_TEST_URL: SITE, BRICOMANAGER_TEST_DIR: dir },
        stdio: 'ignore',
    });
    running.push(second);
    await expect.poll(() => second.exitCode, { timeout: 20_000 }).not.toBeNull();
    expect(running[0]!.exitCode).toBeNull();
});

test('sans réglage de test, l’app installée ouvre le vrai site', async () => {
    test.skip(!process.env.APP_EXE, 'Seulement avec l’app installée');
    const pc = await start('');
    await expect(pc.getByRole('button', { name: 'Se connecter' })).toBeVisible({ timeout: 30_000 });
    const { adresse } = JSON.parse(fs.readFileSync(path.join(desktop, 'adresse.json'), 'utf8'));
    expect(new URL(pc.url()).origin).toBe(adresse);
});

test('copier et coller au clavier marchent', async () => {
    const pc = await start();
    const email = pc.getByLabel('E-mail');
    await email.fill('guy@test.fr');
    await email.press('ControlOrMeta+a');
    await email.press('ControlOrMeta+c');
    await pc.getByLabel('Mot de passe').press('ControlOrMeta+v');
    await expect(pc.getByLabel('Mot de passe')).toHaveValue('guy@test.fr');
});
