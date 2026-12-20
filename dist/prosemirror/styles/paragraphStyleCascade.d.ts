/**
 * The paragraph attrs the style cascade supplies, shared by the load path and
 * the live editor.
 *
 * `toProseDoc` seeds every paragraph with the value its style cascade resolves
 * to (docDefaults, the enclosing table style, the paragraph style chain),
 * because that is what the editor renders with. A paragraph an edit creates —
 * a paste, a structural table command, a replacement that joins paragraphs —
 * must read the same way live, or it paints differently until the document is
 * reopened. Both paths project the cascade through {@link paragraphStyleCascadeAttrs}.
 */
import type { StyleEngine, TableCellParagraphSpacingOverlay } from "../../style-engine/index.js";
import type { Paragraph, ParagraphFormatting, TextFormatting } from "../../types/document.js";
import type { DeepReadonly } from "../../types/documentModel.js";
import type { ParagraphAttrs } from "../schema/nodes.js";
import type { TableStyleRegion } from "./tableStyleRegions.js";
/** The resolver surface the paragraph cascade reads. */
export type ParagraphCascadeResolver = Pick<StyleEngine, "getStyle" | "getDocDefaults" | "getDefaultParagraphStyle" | "getDefaultCharacterStyle" | "getRunStyleOwnProperties" | "resolveParagraphStyleInTable">;
/**
 * Resolve an embedded character-style reference without importing
 * `docDefaults`. The caller already has the paragraph cascade, including
 * document defaults, and will layer these own properties over it.
 */
type ParagraphDefaultFormattingResolver = Pick<StyleEngine, "getStyle" | "getDocDefaults" | "getDefaultParagraphStyle" | "getDefaultCharacterStyle" | "getRunStyleOwnProperties">;
export declare function resolveRunFormattingWithoutDefaults(formatting: DeepReadonly<TextFormatting> | undefined, styleResolver: ParagraphDefaultFormattingResolver | null): DeepReadonly<TextFormatting> | undefined;
/** @internal Recompute a paragraph's inherited run defaults from authored package state. */
export declare function resolveParagraphDefaultTextFormatting(styleId: string | undefined, formatting: DeepReadonly<Paragraph["formatting"]> | undefined, styleResolver: ParagraphDefaultFormattingResolver, options?: {
    includeParagraphMarkRunProperties?: boolean;
}): DeepReadonly<TextFormatting> | undefined;
export type ParagraphStyleCascadeInput = {
    styleId: string | undefined;
    /** What the paragraph states itself; each stated field wins over the cascade. */
    formatting: DeepReadonly<ParagraphFormatting> | undefined;
    styleResolver: ParagraphCascadeResolver;
    /**
     * The enclosing table style's modeled paragraph fields, layered between
     * docDefaults and the paragraph's own style chain (cell paragraphs only).
     */
    tableParagraphOverlay?: TableCellParagraphSpacingOverlay | undefined;
    /** Whether the paragraph mark's own run properties join the run defaults. */
    includeParagraphMarkRunProperties: boolean;
};
export type ParagraphStyleCascade = {
    /** The effective attrs, with the provenance a save needs to keep inherited values out of `w:pPr`. */
    attrs: ParagraphAttrs;
    /** The resolved style cascade the attrs were read from. */
    stylePpr: DeepReadonly<ParagraphFormatting> | undefined;
};
/**
 * Project a paragraph's style cascade onto its editor attrs: each field the
 * paragraph states wins, every other field reads the cascade, and the
 * provenance attrs record which is which.
 */
export declare function paragraphStyleCascadeAttrs({ styleId, formatting, styleResolver, tableParagraphOverlay, includeParagraphMarkRunProperties, }: ParagraphStyleCascadeInput): ParagraphStyleCascade;
/**
 * Pick the modeled paragraph fields out of a table style's (or conditional
 * region's) `w:pPr` for use as the cell-paragraph cascade overlay.
 */
export declare function extractTableParagraphOverlay(pPr: DeepReadonly<ParagraphFormatting> | undefined): TableCellParagraphSpacingOverlay | undefined;
/**
 * The paragraph overlay a table style gives one cell's paragraphs: its base
 * `w:pPr`, then each applicable region's (`regions`, lowest precedence first,
 * from `tableCellStyleRegions`). A table naming no style, or a style the part
 * does not define, reads the default table style (ECMA-376 §17.7.6).
 */
export declare function tableCellParagraphOverlay(styleResolver: Pick<StyleEngine, "getStyle" | "getDefaultTableStyle">, tableStyleId: string | null | undefined, regions: readonly TableStyleRegion[]): TableCellParagraphSpacingOverlay | undefined;
export {};
