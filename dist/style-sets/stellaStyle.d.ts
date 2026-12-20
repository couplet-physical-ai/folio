import { type DocumentPreset, type DocumentStyleSet } from "./types.js";
export declare const STELLA_STYLE_SET_NAME = "Stella Style";
/**
 * A conservative legal drafting system inspired by common continental and
 * common-law contract structure. It uses explicit fonts and neutral punctuation
 * so the package does not depend on a locale-specific Office theme.
 */
export declare const createStellaStyleSet: () => DocumentStyleSet;
export declare const createStellaStyleDocumentPreset: () => DocumentPreset;
