const { contextBridge, ipcRenderer } = require('electron');

// Tout ce que le site peut demander au PC tient dans ces trois actions.
contextBridge.exposeInMainWorld('bricomanager', {
    needsBackup: (name) => ipcRenderer.invoke('needsBackup', name),
    saveBackup: (name, content) => ipcRenderer.invoke('saveBackup', name, content),
    openBackups: () => ipcRenderer.invoke('openBackups'),
});
