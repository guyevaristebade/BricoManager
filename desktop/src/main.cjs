const fs = require('node:fs');
const path = require('node:path');
const { app, BrowserWindow, Menu, ipcMain, shell } = require('electron');
const { adresse } = require('../adresse.json');
const { needsBackup, saveBackup } = require('./backups.cjs');

// Pour les tests : un serveur sur ce PC et un autre dossier que celui de l'utilisateur.
const { BRICOMANAGER_TEST_URL: testUrl, BRICOMANAGER_TEST_DIR: testDir } = process.env;
if (testDir) {
    app.setPath('userData', path.join(testDir, 'reglages'));
    app.setPath('documents', path.join(testDir, 'documents'));
}
const site = /^http:\/\/localhost:\d+$/.test(testUrl ?? '') ? testUrl : new URL(adresse).origin;
const start = `${site}/app`;
const backupDir = path.join(app.getPath('documents'), 'BricoManager');
const localPage = (name) => path.join(__dirname, name);

let window = null;

const originOf = (url) => {
    try {
        return new URL(url).origin;
    } catch {
        return null;
    }
};
// Les liens de magasins et les numéros s'ouvrent dans l'app habituelle du PC, jamais ici.
const openOutside = (url) => {
    if (/^(https?|tel|mailto):/i.test(url)) shell.openExternal(url).catch(() => {});
};
const openBackups = () => {
    fs.mkdirSync(backupDir, { recursive: true });
    return shell.openPath(backupDir);
};

const secure = (contents) => {
    contents.session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
    contents.setWindowOpenHandler(({ url }) => {
        openOutside(url);
        return { action: 'deny' };
    });
    contents.on('will-navigate', (event) => {
        if (originOf(event.url) === site) return;
        event.preventDefault();
        openOutside(event.url);
    });
    contents.on('will-redirect', (event) => {
        if (originOf(event.url) !== site) event.preventDefault();
    });
    contents.on('will-attach-webview', (event) => event.preventDefault());
};

const editMenu = (_event, { isEditable, selectionText }) => {
    if (!isEditable && !selectionText) return;
    Menu.buildFromTemplate([
        { role: 'cut', label: 'Couper', visible: isEditable },
        { role: 'copy', label: 'Copier' },
        { role: 'paste', label: 'Coller', visible: isEditable },
    ]).popup();
};

const mac = process.platform === 'darwin';
const menu = Menu.buildFromTemplate([
    // Sur Mac, le premier menu porte le nom de l'app.
    ...(mac
        ? [
              {
                  label: 'BricoManager',
                  submenu: [
                      { role: 'about', label: 'À propos de BricoManager' },
                      { type: 'separator' },
                      { role: 'hide', label: 'Masquer BricoManager' },
                      { role: 'hideOthers', label: 'Masquer les autres' },
                      { type: 'separator' },
                      { role: 'quit', label: 'Quitter BricoManager' },
                  ],
              },
          ]
        : []),
    {
        label: 'Fichier',
        submenu: [
            {
                label: 'Actualiser',
                accelerator: mac ? 'Cmd+R' : 'F5',
                click: () => window?.loadURL(start).catch(() => {}),
            },
            { label: 'Ouvrir le dossier des copies', click: openBackups },
            ...(mac ? [] : [{ type: 'separator' }, { role: 'quit', label: 'Quitter' }]),
        ],
    },
    {
        // Sans ce menu, les raccourcis copier et coller ne marchent pas sur Mac.
        label: 'Édition',
        submenu: [
            { role: 'undo', label: 'Annuler' },
            { role: 'redo', label: 'Rétablir' },
            { type: 'separator' },
            { role: 'cut', label: 'Couper' },
            { role: 'copy', label: 'Copier' },
            { role: 'paste', label: 'Coller' },
            { role: 'selectAll', label: 'Tout sélectionner' },
        ],
    },
    {
        label: 'Affichage',
        submenu: [
            { role: 'zoomIn', label: 'Agrandir', accelerator: 'CmdOrCtrl+=' },
            { role: 'zoomOut', label: 'Réduire' },
            { role: 'resetZoom', label: 'Taille normale' },
            { type: 'separator' },
            { role: 'togglefullscreen', label: 'Plein écran' },
        ],
    },
]);

const createWindow = async () => {
    window = new BrowserWindow({
        width: 1280,
        height: 840,
        minWidth: 420,
        minHeight: 560,
        title: 'BricoManager',
        backgroundColor: '#ff6b1a',
        autoHideMenuBar: true,
        webPreferences: {
            preload: localPage('preload.cjs'),
            sandbox: true,
            contextIsolation: true,
            nodeIntegration: false,
        },
    });
    const { webContents } = window;
    secure(webContents);
    window.on('closed', () => (window = null));
    webContents.on('context-menu', editMenu);
    webContents.on('did-fail-load', (_event, code, _text, _url, isMainFrame) => {
        // -3 : chargement remplacé par un autre, ce n'est pas une panne.
        if (isMainFrame && code !== -3) void window?.loadFile(localPage('hors-ligne.html'), { query: { start } });
    });
    await window.loadFile(localPage('ouverture.html'));
    // L'échec est traité par did-fail-load.
    await window?.loadURL(start).catch(() => {});
};

// Seule la page du site peut appeler le PC, pas une page affichée à l'intérieur.
const handle = (channel, action) =>
    ipcMain.handle(channel, (event, ...args) => {
        const { senderFrame } = event;
        if (senderFrame?.parent || originOf(senderFrame?.url) !== site) throw new Error('Refusé');
        return action(...args);
    });
handle('needsBackup', (name) => needsBackup(backupDir, name));
handle('saveBackup', (name, content) => saveBackup(backupDir, name, content));
handle('openBackups', async () => void (await openBackups()));

if (!app.requestSingleInstanceLock()) {
    app.quit();
} else {
    // Un deuxième clic sur l'icône ramène la fenêtre déjà ouverte.
    app.on('second-instance', () => {
        if (window?.isMinimized()) window.restore();
        window?.focus();
    });
    app.on('window-all-closed', () => app.quit());
    Menu.setApplicationMenu(menu);
    void app.whenReady().then(createWindow);
}
