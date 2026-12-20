/**
 * Run properties of a paragraph mark (ECMA-376 §17.3.1.29 `w:pPr/w:rPr`).
 *
 * The mark resolves like any run of its paragraph: document defaults, the
 * table style, the paragraph style chain, then a character style the mark
 * names in `w:rStyle` (whose toggles combine per §17.7.3), then the mark's
 * direct properties. The default character style is not applied to the mark.
 */
import { type RunStyleResolver } from "../../prosemirror/runStyleFormatting.js";
import type { ParagraphAttrs as PMParagraphAttrs } from "../../prosemirror/schema/nodes.js";
import type { TextFormatting } from "../../types/document.js";
import type { DeepReadonly } from "../../types/documentModel.js";
/** The mark's own properties: its `w:rStyle` character style under its direct `w:rPr`. */
export declare const resolveParagraphMarkOwnFormatting: (mark: DeepReadonly<TextFormatting> | undefined, styleResolver: RunStyleResolver) => DeepReadonly<TextFormatting> | undefined;
/** The paragraph mark's fully resolved run properties. */
export declare const resolveParagraphMarkFormatting: (pmAttrs: PMParagraphAttrs, styleResolver: RunStyleResolver) => DeepReadonly<TextFormatting> | undefined;
