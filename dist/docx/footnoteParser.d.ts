/**
 * Footnote/Endnote Parser - Parse footnotes.xml and endnotes.xml
 *
 * Footnotes and endnotes are stored in separate XML files within the DOCX package:
 * - word/footnotes.xml - Contains all footnote definitions
 * - word/endnotes.xml - Contains all endnote definitions
 *
 * Each note contains:
 * - An ID that matches references in document.xml (w:footnoteReference, w:endnoteReference)
 * - A type (normal, separator, continuationSeparator, continuationNotice)
 * - Content (paragraphs)
 *
 * The references in the document body are parsed by runParser as NoteReferenceContent.
 *
 * OOXML Reference:
 * - Footnote: w:footnote[@w:id][@w:type]
 * - Endnote: w:endnote[@w:id][@w:type]
 * - Content: w:p (paragraphs)
 */
import type { Endnote, Footnote, MediaFile, RelationshipMap, Theme } from "../types/document.js";
import type { DeepReadonly } from "../types/documentModel.js";
import type { UnnamedParagraphIds } from "./ensureParaIds.js";
import type { NumberingMap } from "./numberingParser.js";
import type { ParseContext } from "./parseContext.js";
import { type PreviewLedger } from "./previewBudget.js";
import type { StyleMap } from "./styleParser.js";
/**
 * Footnote map returned by parseFootnotes
 */
export type FootnoteMap = {
    /** All footnotes indexed by ID */
    byId: Map<number, Footnote>;
    /** Array of all footnotes in document order */
    footnotes: Footnote[];
    /** Get footnote by ID */
    getFootnote: (id: number) => Footnote | undefined;
    /** Check if footnote exists */
    hasFootnote: (id: number) => boolean;
    /** Get all normal (non-separator) footnotes */
    getNormalFootnotes: () => Footnote[];
    /** Get separator footnote if exists */
    getSeparator: () => Footnote | undefined;
    /** Get continuation separator if exists */
    getContinuationSeparator: () => Footnote | undefined;
};
/**
 * Endnote map returned by parseEndnotes
 */
export type EndnoteMap = {
    /** All endnotes indexed by ID */
    byId: Map<number, Endnote>;
    /** Array of all endnotes in document order */
    endnotes: Endnote[];
    /** Get endnote by ID */
    getEndnote: (id: number) => Endnote | undefined;
    /** Check if endnote exists */
    hasEndnote: (id: number) => boolean;
    /** Get all normal (non-separator) endnotes */
    getNormalEndnotes: () => Endnote[];
    /** Get separator endnote if exists */
    getSeparator: () => Endnote | undefined;
    /** Get continuation separator if exists */
    getContinuationSeparator: () => Endnote | undefined;
};
/**
 * Parse footnotes.xml
 *
 * @param footnotesXml - The raw XML content of word/footnotes.xml
 * @param styles - Parsed style map for applying styles
 * @param theme - Parsed theme for color resolution
 * @param numbering - Parsed numbering definitions for lists
 * @param rels - Relationships for resolving hyperlinks
 * @param media - Media files for images
 * @returns FootnoteMap with all footnotes
 */
export declare function parseFootnotes(footnotesXml: string | null, styles?: StyleMap | null, theme?: DeepReadonly<Theme> | null, numbering?: NumberingMap | null, rels?: RelationshipMap | null, media?: Map<string, MediaFile> | null, context?: ParseContext, previews?: PreviewLedger, unnamedIds?: UnnamedParagraphIds): FootnoteMap;
/**
 * Parse endnotes.xml
 *
 * @param endnotesXml - The raw XML content of word/endnotes.xml
 * @param styles - Parsed style map for applying styles
 * @param theme - Parsed theme for color resolution
 * @param numbering - Parsed numbering definitions for lists
 * @param rels - Relationships for resolving hyperlinks
 * @param media - Media files for images
 * @returns EndnoteMap with all endnotes
 */
export declare function parseEndnotes(endnotesXml: string | null, styles?: StyleMap | null, theme?: DeepReadonly<Theme> | null, numbering?: NumberingMap | null, rels?: RelationshipMap | null, media?: Map<string, MediaFile> | null, context?: ParseContext, previews?: PreviewLedger, unnamedIds?: UnnamedParagraphIds): EndnoteMap;
export { parseFootnoteProperties, parseEndnoteProperties, } from "./notePropertiesParser.js";
/**
 * Check if a footnote is a separator (not regular content)
 */
export declare function isSeparatorFootnote(footnote: Footnote): boolean;
/**
 * Check if an endnote is a separator (not regular content)
 */
export declare function isSeparatorEndnote(endnote: Endnote): boolean;
/**
 * Create an empty footnote map
 */
export declare function createEmptyFootnoteMap(): FootnoteMap;
/**
 * Create an empty endnote map
 */
export declare function createEmptyEndnoteMap(): EndnoteMap;
/**
 * Merge multiple footnote maps (e.g., from different documents)
 */
export declare function mergeFootnoteMaps(...maps: FootnoteMap[]): FootnoteMap;
/**
 * Merge multiple endnote maps (e.g., from different documents)
 */
export declare function mergeEndnoteMaps(...maps: EndnoteMap[]): EndnoteMap;
