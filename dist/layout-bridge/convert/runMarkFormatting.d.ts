/**
 * Derives layout RunFormatting from the ProseMirror marks on a text node:
 * mark paint dispositions, bidi wrapper direction, and per-mark formatting.
 */
import type { Mark } from "prosemirror-model";
import { type FontAlternates } from "../../fonts/fontAlternates.js";
import type { RunFormatting } from "../../layout-engine/types.js";
import type { Theme } from "../../types/document.js";
import type { DeepReadonly } from "../../types/documentModel.js";
/**
 * Extract run formatting from ProseMirror marks.
 */
export declare function extractRunFormatting(marks: readonly Mark[], theme?: DeepReadonly<Theme> | null, fontAlternates?: FontAlternates): RunFormatting;
