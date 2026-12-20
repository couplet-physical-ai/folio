import { type FolioLocale } from "./messages/locales.js";
export declare const isFolioLocale: (locale: string) => locale is FolioLocale;
export declare const resolveFolioLocale: (locale: string) => FolioLocale;
