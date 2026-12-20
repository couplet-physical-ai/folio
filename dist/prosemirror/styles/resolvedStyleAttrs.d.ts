import { type NumberingMap } from "../../docx/numberingParser.js";
import type { ParagraphFormatting } from "../../types/document.js";
import type { DeepReadonly } from "../../types/documentModel.js";
import { type DirectParagraphIndentation } from "../paragraphIndentation.js";
import type { ParagraphAttrs, ParagraphAttrsPatch } from "../schema/nodes.js";
import type { ResolvedParagraphStyle } from "./styleResolver.js";
/**
 * Shared helper for projecting a resolved paragraph style onto ProseMirror
 * paragraph node attrs.
 *
 * Both `applyStyle` (toolbar style picker) and the Enter handler's
 * next-style switch need to write the same set of style-controlled attrs.
 * Keeping the projection in one place ensures the two paths stay in sync —
 * a style applied via the picker and a style applied on Enter produce
 * identical paragraph attrs.
 */
type ResolvedStyleIdentity = {
    styleId: string;
    styleName?: string;
};
/**
 * The paragraph attrs a style definition controls. Applying a style resets
 * every one of these to the style's value (or `null` to clear), so a prior
 * style's properties (e.g. a heading's spacing) never leak through. Returns
 * a partial attrs object to merge over the paragraph's existing attrs.
 */
export declare function paragraphAttrsFromResolvedStyle(resolved: ResolvedParagraphStyle, identity: ResolvedStyleIdentity): ParagraphAttrsPatch;
/**
 * The list attrs a style's `w:pPr/w:numPr` controls (numbering reference plus
 * the baked marker-rendering attrs that `toProseDoc` normally derives from
 * `listRendering` at load time). Returns null when the style defines no
 * numbering — applying such a style leaves any existing list attrs alone, so
 * directly-applied (toolbar) lists survive a style switch the way they do in
 * Word, where numbering is not cleared by applying an unnumbered style.
 *
 * When the style does define numbering, the full attr group is reset so a
 * previous list's marker attrs never leak into the new one. Without the
 * numbering definitions the marker template can't be resolved and the painter
 * falls back to a plain decimal marker.
 *
 * The content-derived marker attrs (`listImplicitChildLevelAdvances`,
 * `listMarkerSecondSlotOffsetTwips`) are nulled — they depend on the
 * paragraph's inline LISTNUM fields, which the picker has no view of. A
 * subsequent save + reload re-derives them from the document content.
 */
export declare function listAttrsFromResolvedStyle(resolved: ResolvedParagraphStyle, numbering: NumberingMap | null | undefined): ParagraphAttrsPatch | null;
/** Project one resolved numbering level into the complete editor attr group. */
export declare function listAttrsFromNumbering(numPr: {
    numId: number;
    ilvl: number;
}, numbering: NumberingMap | null | undefined): ParagraphAttrsPatch;
type ListIndentationLayersOptions = {
    styleFormatting: DeepReadonly<ParagraphFormatting> | undefined;
    numberingSource: "style" | "paragraph";
    numPr: {
        numId: number;
        ilvl: number;
    } | undefined;
    numbering: NumberingMap | null | undefined;
};
/**
 * The indentation a numbering level folds into the paragraph's model
 * formatting, as the load path reads it. The style chain's values stay with
 * the style.
 */
export declare const listLevelModelIndentation: (options: ListIndentationLayersOptions) => DirectParagraphIndentation;
type ListIndentationProvenanceOptions = ListIndentationLayersOptions & {
    direct: DirectParagraphIndentation | undefined;
};
/** Project effective indentation and both inheritance layers together. */
export declare function listIndentationProvenancePatch({ direct, ...layers }: ListIndentationProvenanceOptions): ParagraphAttrsPatch;
/**
 * The indentation a paragraph leaving its list keeps: the level's indentation
 * it only read from its numbering goes with the numbering, back to what its
 * style gives, while an indentation of its own stays. The inverse of
 * {@link listLevelIndentAttrPatch}.
 */
export declare function listLevelIndentRemovalPatch(attrs: Readonly<ParagraphAttrs>, numbering: NumberingMap | null | undefined): ParagraphAttrsPatch;
/** Recompute every level-dependent attr when a paragraph changes list level. */
export declare function listLevelAttrPatch(attrs: Pick<ParagraphAttrs, "listImplicitChildLevelAdvances" | "_originalFormatting" | "_resolvedFormatting" | "_styleResolvedFormatting" | "numPr" | "numPrFromStyle" | "indentLeft" | "indentRight" | "indentFirstLine" | "hangingIndent">, ilvl: number, numbering: NumberingMap | null | undefined): ParagraphAttrsPatch;
export {};
