/**
 * Paragraph Parser - Parse paragraphs (w:p) with complete formatting
 *
 * A paragraph is the fundamental block-level element containing text runs,
 * hyperlinks, bookmarks, and fields.
 *
 * OOXML Reference:
 * - Paragraph: w:p
 * - Paragraph properties: w:pPr
 * - Content: runs, hyperlinks, bookmarks, fields
 */
import type { MediaFile, Paragraph, ParagraphFormatting, ParagraphMarkPropertyChange, ParagraphPropertyChange, RelationshipMap, Theme } from "../types/document.js";
import type { DeepReadonly } from "../types/documentModel.js";
import type { NumberingMap } from "./numberingParser.js";
import { type PreviewLedger } from "./previewBudget.js";
import type { StyleMap } from "./styleParser.js";
import type { XmlElement } from "./xmlParser.js";
export declare function parseParagraphPropertyChanges(pPr: XmlElement | null, theme: DeepReadonly<Theme> | null, currentFormatting: ParagraphFormatting | undefined): ParagraphPropertyChange[] | undefined;
export declare const parseParagraphMarkPropertyChange: (pPr: XmlElement, theme: DeepReadonly<Theme> | null) => ParagraphMarkPropertyChange | undefined;
type ParseParagraphOptions = {
    fieldSeparators?: boolean[];
    inHeaderFooter?: boolean;
    rootXmlns?: Record<string, string>;
    /** The ledger of the package this paragraph belongs to. */
    previews: PreviewLedger;
    /** Delay run merging until a source-position-dependent enrichment pass completes. */
    runConsolidation?: "immediate" | "deferred";
};
/**
 * Parse a paragraph element (w:p)
 *
 * @param node - The w:p XML element
 * @param styles - Style map for resolving style references
 * @param theme - Theme for resolving theme colors/fonts
 * @param numbering - Numbering definitions for list info
 * @param rels - Relationship map for resolving hyperlink URLs
 * @param media - Media files map for image data
 * @param options - Parsing options for context-specific body behavior; a
 *   paragraph read without them charges its previews to no package
 * @returns Parsed Paragraph object
 */
export declare function parseParagraph(node: XmlElement, styles: StyleMap | null, theme: DeepReadonly<Theme> | null, numbering: NumberingMap | null, rels?: RelationshipMap | null, media?: Map<string, MediaFile> | null, options?: ParseParagraphOptions): Paragraph;
/**
 * Get plain text from a paragraph
 *
 * @param paragraph - Parsed Paragraph object
 * @returns Concatenated text content
 */
export declare function getParagraphText(paragraph: Paragraph): string;
/**
 * Check if a paragraph is empty (no visible content)
 *
 * @param paragraph - Parsed Paragraph object
 * @returns true if paragraph has no visible content
 */
export declare function isEmptyParagraph(paragraph: Paragraph): boolean;
/**
 * Check if a paragraph is a list item
 *
 * @param paragraph - Parsed Paragraph object
 * @returns true if paragraph has numbering properties
 */
export declare function isListItem(paragraph: Paragraph): boolean;
/**
 * Get the list level of a paragraph (0-8)
 *
 * @param paragraph - Parsed Paragraph object
 * @returns List level or undefined if not a list item
 */
export declare function getListLevel(paragraph: Paragraph): number | undefined;
/**
 * Check if paragraph has a specific style
 *
 * @param paragraph - Parsed Paragraph object
 * @param styleId - Style ID to check for
 * @returns true if paragraph has the specified style
 */
export declare function hasStyle(paragraph: Paragraph, styleId: string): boolean;
/**
 * Check if paragraph starts with a template variable {{...}}
 *
 * @param paragraph - Parsed Paragraph object
 * @returns The variable name or null
 */
export declare function getTemplateVariable(paragraph: Paragraph): string | null;
export {};
