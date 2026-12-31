// Présent seulement dans l'app Windows (voir desktop/src/preload.cjs).
interface WindowsApp {
    needsBackup: (name: string) => Promise<boolean>;
    saveBackup: (name: string, content: ArrayBuffer) => Promise<void>;
    openBackups: () => Promise<void>;
}
declare global {
    interface Window {
        bricomanager?: WindowsApp;
    }
}
export const windowsApp = () => (typeof window === 'undefined' ? undefined : window.bricomanager);
