/**
 * Highlight/Background Color Mark Extension
 */
import type { TextFormatting } from "../../../types/document.js";
import type { MarkExtension } from "../types.js";
type HighlightColor = NonNullable<TextFormatting["highlight"]>;
export declare const normalizeCssColorKey: (value: string) => string;
export declare const parseDOMHighlightColor: (value: string) => HighlightColor | null;
export declare const HighlightExtension: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
export {};
