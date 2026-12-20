/**
 * Shared text-measurement policy.
 *
 * Keep authored typography decisions here so layout measurement, worker
 * requests, and painting cannot interpret the same run differently.
 */
import type { RunFormatting } from "../types.js";
import type { FontStyle } from "./measureTypes.js";
export declare const FONT_KERNING_MODE: {
    readonly enabled: "normal";
    readonly disabled: "none";
};
export type FontKerningMode = (typeof FONT_KERNING_MODE)[keyof typeof FONT_KERNING_MODE];
type RunKerningInput = Pick<RunFormatting, "fontSize" | "kerningMinPt">;
/** Resolve an authored kerning threshold against the effective run size. */
export declare function getRunFontKerningMode(run: RunKerningInput, fallbackFontSize: number): FontKerningMode;
/** Convert normalized measurement style into the canvas/CSS kerning mode. */
export declare function getFontKerningMode(style: Pick<FontStyle, "kerning">): FontKerningMode;
/** Count ordinary ASCII spaces that justification may compress. */
export declare function countCompressibleSpaces(text: string): number;
/** Paint OOXML no-break hyphens with the ordinary hyphen glyph. */
export declare function toPaintedText(text: string): string;
export {};
