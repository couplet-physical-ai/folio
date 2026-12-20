import type { FolioContentParagraphIndentation } from "../compare/content-types.js";
import type { ParagraphFormatting } from "../types/document.js";
import type { DeepReadonly } from "../types/documentModel.js";
import type { ParagraphAttrs } from "./schema/nodes.js";
/** The authored `w:ind` attribute cluster. */
export type DirectParagraphIndentation = FolioContentParagraphIndentation;
/** Project only authored `w:ind` attributes, preserving zero and false. */
export declare const paragraphIndentationFromFormatting: (formatting: DeepReadonly<ParagraphFormatting> | null | undefined) => DirectParagraphIndentation | undefined;
/**
 * Read direct indentation without materializing values inherited from a style:
 * the `w:ind` a save writes for the paragraph.
 *
 * A field the source stated reads at its current value. A field it did not
 * reads only when an edit set it to something the style cascade does not
 * supply — reading `_originalFormatting` alone missed every indentation a
 * command set on a paragraph whose source stated none. A hanging indent reads
 * with a negative `indentFirstLine`, as the model states it.
 */
export declare const directParagraphIndentation: (attrs: ParagraphAttrs) => DirectParagraphIndentation | undefined;
export declare const paragraphIndentationEqual: (left: DirectParagraphIndentation | null | undefined, right: DirectParagraphIndentation | null | undefined) => boolean;
/** Replace the complete direct `w:ind` cluster in canonical formatting. */
/** A new record whose nested values stay shared with `formatting`. */
export declare function withDirectParagraphIndentation(formatting: ParagraphFormatting | null | undefined, indentation: DirectParagraphIndentation | null | undefined): ParagraphFormatting | undefined;
export declare function withDirectParagraphIndentation(formatting: DeepReadonly<ParagraphFormatting> | null | undefined, indentation: DirectParagraphIndentation | null | undefined): DeepReadonly<ParagraphFormatting> | undefined;
type ParagraphIndentationAttrPatchOptions = {
    direct: DirectParagraphIndentation | null | undefined;
    inherited: DirectParagraphIndentation | null | undefined;
};
/** Project direct-over-inherited indentation into paragraph attrs. */
export declare const paragraphIndentationAttrPatch: ({ direct, inherited, }: ParagraphIndentationAttrPatchOptions) => Record<string, unknown>;
export {};
