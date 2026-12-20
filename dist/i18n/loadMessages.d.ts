import { Result, type TaggedErrorClass } from "better-result";
import type { FolioMessages } from "./messages.js";
import type { FolioLocale } from "./messages/locales.js";
type TranslatedFolioLocale = Exclude<FolioLocale, "en">;
export type FolioMessageAssetOptions = {
    /** Absolute directory URL holding `i18n/<locale>.json` files. */
    readonly baseUrl?: string | URL;
    /** Catalogs the host already holds, used without fetching. */
    readonly catalogs?: Readonly<Partial<Record<TranslatedFolioLocale, FolioMessages>>>;
};
declare const FolioMessageCatalogErrorBase: TaggedErrorClass<"FolioMessageCatalogError">;
export declare class FolioMessageCatalogError extends FolioMessageCatalogErrorBase<{
    message: string;
    locale: TranslatedFolioLocale;
    cause: unknown;
}> {
}
/** Read English or a translated catalog that has already loaded. */
export declare const getLoadedFolioMessages: (locale: string) => FolioMessages | undefined;
/** Load just the catalog for the requested locale. */
export declare const loadFolioMessages: (locale: string) => Promise<FolioMessages>;
/** Load every translated catalog needed by `locales` before mounting UI. */
export declare const preloadFolioMessages: (locales: Iterable<string>) => Promise<Result<void, FolioMessageCatalogError>>;
/** Set where translated catalogs come from. Call before mounting editors. */
export declare const configureFolioMessageAssets: (options: FolioMessageAssetOptions) => void;
/** Test seam: forget translated catalogs and asset configuration. */
export declare const resetFolioMessageAssets: () => void;
export {};
