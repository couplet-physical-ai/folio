import { configureFolioMessageAssets, type FolioMessageAssetOptions, FolioMessageCatalogError, loadFolioMessages, preloadFolioMessages } from "./loadMessages.js";
export { isFolioLocale } from "./locales.js";
export { FOLIO_LOCALES, type FolioLocale } from "./messages/locales.js";
export { configureFolioMessageAssets, FolioMessageCatalogError, loadFolioMessages, preloadFolioMessages, type FolioMessageAssetOptions, };
type FolioMessageTree = {
    [key: string]: string | FolioMessageTree;
};
export type FolioMessages = {
    folio: FolioMessageTree;
};
/**
 * Read the requested catalog after it has loaded. English is always available;
 * an unloaded or failed translated catalog falls back to English. Await
 * `loadFolioMessages` or `preloadFolioMessages` before mounting translated UI.
 */
export declare const getFolioMessages: (locale: string) => FolioMessages;
