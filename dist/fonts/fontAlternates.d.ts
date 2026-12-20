import type { FontTable } from "../types/document.js";
export type FontAlternates = ReadonlyMap<string, string>;
/** Build a document-scoped primary-name → OOXML alternate-name lookup. */
export declare const buildFontAlternates: (fontTable: FontTable | null | undefined) => FontAlternates;
export declare const getFontAlternate: (family: string | undefined, alternates: FontAlternates | undefined) => string | undefined;
