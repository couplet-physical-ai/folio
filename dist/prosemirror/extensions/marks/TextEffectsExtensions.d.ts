/**
 * Additional Text Effect Mark Extensions
 *
 * Emboss (w:emboss), Imprint/Engrave (w:imprint), Text Shadow (w:shadow),
 * Emphasis Marks (w:em), Text Outline (w:outline)
 */
import type { MarkExtension } from "../types.js";
/**
 * Emboss — raised text effect via text-shadow
 */
export declare const EmbossExtension: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
/**
 * Imprint/Engrave — engraved text effect via text-shadow
 */
export declare const ImprintExtension: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
/**
 * Text Shadow (w:shadow) — subtle drop shadow on text
 */
export declare const TextShadowExtension: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
/**
 * Emphasis Mark (w:em) — dot/circle/comma above/below text
 */
export declare const EmphasisMarkExtension: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
/**
 * Text Outline (w:outline) — outlined text with no fill
 */
export declare const TextOutlineExtension: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
