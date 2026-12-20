/**
 * Document Body Parser - Parse document.xml body content
 *
 * Parses the main document body (w:body) containing paragraphs, tables,
 * and section properties. Also detects template variables {{...}}.
 *
 * OOXML Reference:
 * - Root: w:document
 * - Body: w:body
 * - Content: w:p (paragraphs), w:tbl (tables), w:sdt (structured document tags)
 * - Final section properties: w:body/w:sectPr
 */
import type { BlockContent, DocumentBackground, DocumentBody, MediaFile, Paragraph, RelationshipMap, Section, SectionProperties, Table, Theme } from "../types/document.js";
import type { DeepReadonly } from "../types/documentModel.js";
import type { NumberingMap } from "./numberingParser.js";
import type { ParseContext } from "./parseContext.js";
import { type PreviewLedger } from "./previewBudget.js";
import type { StyleMap } from "./styleParser.js";
import type { XmlElement } from "./xmlParser.js";
/**
 * Extract template variables from text
 *
 * @param text - Text to search for variables
 * @returns Array of unique variable names (without braces)
 */
export declare function extractTemplateVariables(text: string): string[];
/**
 * Extract all template variables from document content
 *
 * @param content - Array of paragraphs and tables
 * @returns Array of unique variable names
 */
export declare function extractAllTemplateVariables(content: BlockContent[]): string[];
/**
 * Build sections from content based on section properties in paragraphs
 *
 * In OOXML, sections are delimited by:
 * 1. w:pPr/w:sectPr within a paragraph (marks end of a section)
 * 2. w:body/w:sectPr (final section properties)
 *
 * @param content - All block content
 * @param finalSectPr - Final section properties from body
 * @returns Array of sections
 */
export declare function buildSections(content: BlockContent[], finalSectPr: SectionProperties | undefined): Section[];
/**
 * Rebuild a body's sections over its blocks once a normaliser removed some,
 * as a reopen of the saved body reads them: a final section left holding
 * nothing goes, as it does when a body ends with a section-ending paragraph.
 */
export declare const rebuildBodySections: (documentBody: DocumentBody) => void;
/** Read the page background declared directly under `w:document`. */
export declare function parseDocumentBackground(documentEl: XmlElement, context: ParseContext | undefined): DocumentBackground | undefined;
/** A Word paragraph that cannot change body metadata or contribute a barrier. */
export declare const isPlainDocumentMetadataParagraph: (paragraph: XmlElement) => boolean;
/** Read the section properties attached to the body itself. */
export declare const parseFinalBodySectionProperties: (body: XmlElement, context?: ParseContext) => SectionProperties | undefined;
/**
 * Parse document.xml body content
 *
 * @param xml - Raw XML content of document.xml
 * @param styles - Parsed style map
 * @param theme - Parsed theme
 * @param numbering - Parsed numbering definitions
 * @param rels - Document relationships
 * @param media - Media files
 * @param context - Where normalisations are reported
 * @param previews - The ledger of the package this body belongs to; a body
 *   read on its own charges its previews to no package
 * @returns DocumentBody with content, sections, and template variables
 */
export declare function parseDocumentBody(xml: string, styles?: StyleMap | null, theme?: DeepReadonly<Theme> | null, numbering?: NumberingMap | null, rels?: RelationshipMap | null, media?: Map<string, MediaFile> | null, context?: ParseContext, previews?: PreviewLedger): DocumentBody;
type ParsedDocumentBodyOptions = {
    doc: XmlElement;
    styles: StyleMap | null;
    theme: DeepReadonly<Theme> | null;
    numbering: NumberingMap | null;
    rels: RelationshipMap | null;
    media: Map<string, MediaFile> | null;
    context?: ParseContext | undefined;
    previews: PreviewLedger;
};
/** Consume the same tree the import identity pass repaired. */
export declare const parseDocumentBodyTree: ({ doc, styles, theme, numbering, rels, media, context, previews, }: ParsedDocumentBodyOptions) => DocumentBody;
/**
 * Get all paragraphs from document body (flattened)
 */
export declare function getAllParagraphs(body: DocumentBody): Paragraph[];
/**
 * Get all tables from document body
 */
export declare function getAllTables(body: DocumentBody): Table[];
/**
 * Count total paragraphs in document
 */
export declare function getParagraphCount(body: DocumentBody): number;
/**
 * Get section count
 */
export declare function getSectionCount(body: DocumentBody): number;
/**
 * Check if document has template variables
 */
export declare function hasTemplateVariables(body: DocumentBody): boolean;
export {};
