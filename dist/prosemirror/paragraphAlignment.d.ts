import type { ParagraphAlignment } from "../types/document.js";
import type { ParagraphAttrs } from "./schema/nodes.js";
/**
 * Read the authored paragraph-level `w:jc`, independently of the effective
 * alignment used for layout. Imported and command-authored paragraphs carry
 * explicit provenance; the final branch covers PM-created content whose
 * effective value is observably different from its style.
 */
export declare const directParagraphAlignment: (attrs: ParagraphAttrs) => ParagraphAlignment | undefined;
