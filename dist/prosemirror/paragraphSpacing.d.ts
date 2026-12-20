import type { FolioAIParagraphSpacing } from "../ai-edits/types.js";
import type { ParagraphFormatting } from "../types/document.js";
import type { ParagraphAttrs } from "./schema/nodes.js";
/** The complete modeled attribute set of one direct `w:pPr/w:spacing`. */
export declare const DIRECT_PARAGRAPH_SPACING_KEYS: readonly [
    "spaceBefore",
    "spaceAfter",
    "lineSpacing",
    "lineSpacingRule",
    "beforeAutospacing",
    "afterAutospacing"
];
export type DirectParagraphSpacing = FolioAIParagraphSpacing;
type ExactLineSpacingProvenance = Exclude<NonNullable<ParagraphAttrs["lineSpacingExplicit"]>, boolean>;
export declare const lineSpacingProvenanceFromSpacing: (spacing: DirectParagraphSpacing | null | undefined) => ExactLineSpacingProvenance | undefined;
/** Project only authored `w:spacing` attributes, preserving explicit zero and false. */
export declare const paragraphSpacingFromFormatting: (formatting: DirectParagraphSpacing | null | undefined) => DirectParagraphSpacing | undefined;
/**
 * Read direct spacing independently of the effective values used for layout.
 * Imported and command-authored paragraphs keep their source in
 * `_originalFormatting`; explicit PM attrs cover newly created content.
 */
export declare const directParagraphSpacing: (attrs: ParagraphAttrs) => DirectParagraphSpacing | undefined;
/** Structural equality for the canonical, fixed-order spacing projection. */
export declare const paragraphSpacingEqual: (left: DirectParagraphSpacing | null | undefined, right: DirectParagraphSpacing | null | undefined) => boolean;
/** Replace the complete direct `w:spacing` cluster in canonical formatting. */
export declare const withDirectParagraphSpacing: (formatting: ParagraphFormatting | null | undefined, spacing: DirectParagraphSpacing | null | undefined) => ParagraphFormatting | undefined;
type ParagraphSpacingAttrPatchOptions = {
    direct: DirectParagraphSpacing | null | undefined;
    inherited: DirectParagraphSpacing | null | undefined;
};
/** Project direct-over-inherited spacing into the attrs consumed by layout. */
export declare const paragraphSpacingAttrPatch: ({ direct, inherited, }: ParagraphSpacingAttrPatchOptions) => Record<string, unknown>;
export {};
