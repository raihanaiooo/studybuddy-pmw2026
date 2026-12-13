/** Dialog aplikasi (GlobalUiManager menimpa window.alert/prompt menjadi versi berjanji). Dibungkus agar bertipe. */
type AsyncAlert = (message: string) => Promise<void>;
type AsyncPrompt = (message: string) => Promise<string | null>;
type AsyncConfirm = (message: string) => Promise<boolean>;

export const showAlert: AsyncAlert = (message) => (window.alert as unknown as AsyncAlert)(message);
export const showPrompt: AsyncPrompt = (message) => (window.prompt as unknown as AsyncPrompt)(message);
export const askConfirm: AsyncConfirm = (message) => (window.confirm as unknown as AsyncConfirm)(message);
