declare const InvalidFolioReportBuilderOptionsErrorBase: TaggedErrorClass<"InvalidFolioReportBuilderOptionsError">;
/**
 * Headless document builders.
 *
 * Thin constructors for the `@stll/docx-core` model so a server can assemble
 * a report in code (`createEmptyDocument` → push blocks → `createDocx`)
 * without hand-writing model literals. They build model values only; the
 * serializer owns the OOXML.
 */
import { type TaggedErrorClass } from "better-result";
import type { ShadingProperties } from "../../types/colors.js";
import type { Hyperlink, Paragraph, ParagraphContent, Run, Table } from "../../types/content.js";
import type { Document } from "../../types/document.js";
import type { ParagraphFormatting, TextFormatting } from "../../types/formatting.js";
export declare const HEADING_LEVELS: readonly [1, 2, 3, 4, 5, 6];
export type HeadingLevel = (typeof HEADING_LEVELS)[number];
/**
 * A builder received a value outside the model's domain (a zero `gridSpan`,
 * a negative column width, a reversed TOC range). Thrown at the boundary so
 * the invalid value never reaches the serializer.
 */
export declare class InvalidFolioReportBuilderOptionsError extends InvalidFolioReportBuilderOptionsErrorBase<{
    message: string;
    path: string;
}> {
}
export declare const run: (text: string, formatting?: TextFormatting) => Run;
export declare const paragraph: (content: string | ParagraphContent[], formatting?: ParagraphFormatting) => Paragraph;
type HeadingOptions = {
    text: string;
    level: HeadingLevel;
};
/** A paragraph in the `Heading<level>` style. */
export declare const heading: ({ text, level }: HeadingOptions) => Paragraph;
/** An empty paragraph carrying a hard page break. */
export declare const pageBreak: () => Paragraph;
type HyperlinkTarget = {
    href: string;
    anchor?: never;
} | {
    anchor: string;
    href?: never;
};
type HyperlinkOptions = HyperlinkTarget & {
    text: string;
    formatting?: TextFormatting;
    tooltip?: string;
};
/**
 * An external (`href`) or in-document (`anchor`, a bookmark name) link. The
 * relationship for an external link is minted when the document is written.
 */
export declare const hyperlink: ({ text, formatting, tooltip, href, anchor, }: HyperlinkOptions) => Hyperlink;
type BookmarkOptions = {
    name: string;
    content: ParagraphContent[];
    /**
     * Bookmark id, unique per document. Defaults to a process-wide counter,
     * which is unique for documents built from scratch; pass an explicit id
     * when adding bookmarks to a parsed document.
     */
    id?: number;
};
/** `content` wrapped in a named bookmark, the target of `hyperlink({ anchor })`. */
export declare const bookmark: ({ name, content, id, }: BookmarkOptions) => ParagraphContent[];
export type TableCellSpec = string | {
    content: Paragraph[];
    shading?: ShadingProperties;
    gridSpan?: number;
    vMerge?: "restart" | "continue";
};
type TableOptions = {
    /** Header row labels; rendered bold, optionally shaded and repeated per page. */
    header?: string[];
    rows: TableCellSpec[][];
    /** Grid column widths in twips. Omitted: the consumer autofits. */
    columnWidths?: number[];
    headerShading?: ShadingProperties;
    /** Repeat the header row at the top of every page (default true). */
    repeatHeader?: boolean;
};
/**
 * A full-width grid table in the `TableGrid` style. A string cell becomes one
 * plain paragraph; an object cell supplies its own paragraphs plus optional
 * shading and horizontal (`gridSpan`) or vertical (`vMerge`) merge.
 */
export declare const table: ({ header, rows, columnWidths, headerShading, repeatHeader, }: TableOptions) => Table;
/**
 * Register an endnote on `doc` and return the reference run to place in body
 * text. Allocates the next free endnote id (Word reserves 0 and -1 for the
 * separator notes) and pushes the note into `doc.package.endnotes`.
 */
export declare const endnote: (doc: Document, content: string | Paragraph[]) => Run;
type TableOfContentsOptions = {
    /** Heading levels to include, `1 <= from <= to <= 9` (default 1-3). */
    levels?: {
        from: number;
        to: number;
    };
    /** Make entries hyperlinks (`\h`, default true). */
    hyperlinks?: boolean;
    /** Result text shown until the consumer recomputes the field. */
    placeholderText?: string;
};
/**
 * A paragraph holding a dirty `TOC` field, so the consumer recomputes the
 * table on open. Set `package.settings.updateFields` as well to have Word
 * recompute without prompting for each field.
 */
export declare const createTableOfContentsField: ({ levels, hyperlinks, placeholderText, }?: TableOfContentsOptions) => Paragraph;
export {};
