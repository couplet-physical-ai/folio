import type { MarkExtension } from "../types.js";
/** Preserve OOXML `w:lang` and expose its primary language to the editing DOM. */
export declare const LanguageExtension: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
