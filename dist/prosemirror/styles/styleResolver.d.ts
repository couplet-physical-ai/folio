/**
 * Style Resolver for ProseMirror Editor
 *
 * Resolves OOXML style definitions to final paragraph and run properties.
 * Handles the cascade:
 * 1. Document defaults (docDefaults)
 * 2. Normal style (if no explicit styleId)
 * 3. Style chain (basedOn inheritance - already resolved by styleParser)
 * 4. Inline properties
 *
 * For paragraphs inside a table cell, `resolveParagraphStyleInTable` inserts
 * an additional layer between docDefaults and the Normal/style chain: the
 * enclosing table style's modeled paragraph properties (`w:pPr`). See its doc
 * comment for the full cascade order.
 *
 * Based on ECMA-376 style cascade rules.
 */
import { type BuiltInStyleIndex } from "../../docx/builtInStyles.js";
import type { DocDefaults, ParagraphFormatting, ParagraphNumberingOverride, Style, StyleDefinitions, TextFormatting } from "../../types/document.js";
import type { DeepReadonly } from "../../types/documentModel.js";
/**
 * Resolved style properties ready for rendering
 */
export type ResolvedParagraphStyle = DeepReadonly<{
    /** Paragraph formatting (alignment, spacing, indentation, etc.) */
    paragraphFormatting?: ParagraphFormatting;
    /** Default run formatting from the style */
    runFormatting?: TextFormatting;
}>;
/**
 * A style the resolver hands out: the document's own definition, shared with
 * the document and every other caller, so nobody may write to it.
 */
export type ReadonlyStyle = DeepReadonly<Style>;
/** Run formatting the resolver hands out; see {@link ReadonlyStyle}. */
export type ReadonlyTextFormatting = DeepReadonly<TextFormatting>;
/**
 * Paragraph fields sourced from the table style enclosing a cell paragraph:
 * the table style's own `w:pPr`, then the applicable
 * `w:tblStylePr` conditional region's `w:pPr` layered on top (already merged
 * by the caller — see `resolveTableBaseStyle`/`resolveTableStyleConditional`
 * in toProseDoc.ts).
 *
 * Deliberately narrower than the full {@link ParagraphFormatting}: spacing
 * affects table-row height, while `frame` participates in lossless page-break
 * ownership checks. Other fields remain out of scope until their table-style
 * projection is modeled end to end.
 */
export type TableCellParagraphSpacingOverlay = DeepReadonly<Pick<ParagraphFormatting, "spaceBefore" | "spaceAfter" | "lineSpacing" | "lineSpacingRule" | "contextualSpacing" | "frame">>;
export declare const styleResolverSource: (resolver: StyleResolver) => DeepReadonly<StyleDefinitions> | undefined;
/**
 * StyleResolver provides efficient access to resolved style properties
 */
export declare class StyleResolver {
    private readonly stylesById;
    private builtInStyleIndex;
    private readonly docDefaults;
    private readonly defaultParagraphStyle;
    private readonly defaultCharacterStyle;
    private readonly defaultTableStyle;
    constructor(styleDefinitions: DeepReadonly<StyleDefinitions> | undefined);
    /**
     * Get a style by ID
     */
    getStyle(styleId: string): ReadonlyStyle | undefined;
    /**
     * This document's styles indexed by the built-in they are, so a consumer can
     * ask whether a paragraph is a heading without matching an English style id.
     * Built on first use and kept: the resolver outlives a single query, and the
     * outline sidebar rebuilds its heading list on every transaction.
     */
    get builtInStyles(): BuiltInStyleIndex;
    /**
     * Get all available paragraph styles (for toolbar dropdown)
     */
    getParagraphStyles(): ReadonlyStyle[];
    /**
     * Resolve paragraph style properties, including docDefaults cascade
     *
     * @param styleId - The style ID to resolve (e.g., 'Heading1', 'Normal')
     * @returns Resolved paragraph and run formatting
     */
    resolveParagraphStyle(styleId: string | undefined | null): ResolvedParagraphStyle;
    /**
     * Resolve paragraph style properties for a paragraph inside a table cell,
     * layering the modeled enclosing-table paragraph fields into the
     * cascade between docDefaults and the paragraph's own style chain.
     *
     * Per ECMA-376 §17.7.2, a cell paragraph's properties resolve in this
     * order (later wins):
     *   1. docDefaults (`w:pPrDefault`)
     *   2. the enclosing table style's `w:pPr` (`tableParagraphOverlay`, here)
     *   3. the paragraph's own style chain (`w:pStyle` + `basedOn` ancestors)
     *   4. direct formatting on the paragraph (`w:pPr`)
     *
     * Layer 4 is applied by the caller (`paragraphFormattingToAttrs`), which
     * already prefers the paragraph's direct formatting over this method's
     * result. Layer 3 is applied below, after the overlay, so an explicit
     * paragraph style still wins over the table for any field it sets.
     *
     * @param styleId - The paragraph's style ID (e.g., 'Heading1', 'Normal')
     * @param tableParagraphOverlay - Modeled paragraph fields from the
     *   enclosing table style (base `pPr` merged with the applicable
     *   conditional region), or `undefined` when the paragraph isn't in a
     *   table cell, the table has no style, or the style sets none of them.
     * @returns Resolved paragraph and run formatting
     */
    resolveParagraphStyleInTable(styleId: string | undefined | null, tableParagraphOverlay: TableCellParagraphSpacingOverlay | undefined): ResolvedParagraphStyle;
    private resolveParagraphFormatting;
    private resolveParagraphStyleCascade;
    /**
     * Resolve the style applied to the paragraph that follows one styled with
     * `styleId` when the user presses Enter (OOXML `w:next`, §17.7.4.10).
     *
     * Returns null when the style has no `w:next`, when `next` points back at
     * the same style (the common heading-stays-heading case is handled by the
     * caller), when the style is unknown, when `next` is a dangling reference
     * to a style that does not exist, or when the target is not a paragraph
     * style (malformed DOCX may point `w:next` at a character or table style;
     * writing such an ID into a paragraph's `styleId` would create an invalid
     * reference).
     */
    getNextStyleId(styleId: string | undefined | null): string | null;
    /**
     * Get all available table styles (for style gallery)
     */
    getTableStyles(): ReadonlyStyle[];
    /**
     * Resolve run (character) style properties
     *
     * @param styleId - The character style ID to resolve
     * @returns Resolved text formatting
     */
    resolveRunStyle(styleId: string | undefined | null): ReadonlyTextFormatting | undefined;
    /**
     * Get a character style's own properties WITHOUT docDefaults.
     * Used when the caller already has docDefaults applied (e.g., from paragraph style resolution).
     * This prevents docDefault fonts from incorrectly overriding paragraph style fonts.
     */
    getRunStyleOwnProperties(styleId: string | undefined | null): ReadonlyTextFormatting | undefined;
    /**
     * Get document defaults
     */
    getDocDefaults(): DeepReadonly<DocDefaults> | undefined;
    /**
     * Get default paragraph style (usually "Normal")
     */
    getDefaultParagraphStyle(): ReadonlyStyle | undefined;
    /**
     * Get default character style.
     */
    getDefaultCharacterStyle(): ReadonlyStyle | undefined;
    /**
     * Get default table style.
     */
    getDefaultTableStyle(): ReadonlyStyle | undefined;
    /**
     * Check if a style exists
     */
    hasStyle(styleId: string): boolean;
    private findDefaultStyle;
}
/**
 * Create a style resolver from document's style definitions
 */
export declare function createStyleResolver(styleDefinitions: DeepReadonly<StyleDefinitions> | undefined): StyleResolver;
/** The same ordered paragraph tiers, without unrelated run or paragraph fields. */
export declare const resolveStyleParagraphNumbering: (resolver: StyleResolver, styleId: string | undefined | null) => ParagraphNumberingOverride | undefined;
