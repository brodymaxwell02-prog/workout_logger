import type { AlertState } from './rest-alerts';

// Safari can only alert people through a server, and this app has none.
export const setRestAlert = async (_end: number | null): Promise<void> => {};
export const clearRestAlert = () => {};
export const alertState = async (): Promise<AlertState> => 'none';
export const askForAlerts = async (): Promise<void> => {};
export const openAlertSettings = () => {};
