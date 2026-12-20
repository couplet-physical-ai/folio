/**
 * The content of a source's page headers and footers carried onto the
 * template's.
 *
 * The output's headers and footers are the template's. With
 * `sourceHeaders: "keep"` the content of the headers and footers the
 * source's first section shows (text, tables, pictures, fields) is added
 * after the template's own content, in the header or footer that shows on
 * the same pages: the first page, the other pages, even pages. Bookmarks
 * and comment marks are left out of the copy; pictures are copied with
 * their parts. A header or footer that shows nothing (empty paragraphs)
 * adds nothing.
 *
 * Pages map as the source shows them: without a distinct first page the
 * source's first page shows its default header; without distinct even
 * pages its even pages do too. Where the output has no distinct first page
 * (or even pages) and the source shows other content there than on its
 * other pages, that content is left out and counted, as the template
 * decides which pages differ. Where the template has no header or footer
 * for those pages, a new part holds the carried content.
 */
import { Result } from "better-result";
import type { RelationshipMap } from "../../../types/document.js";
import { type XmlElement } from "../../xmlParser.js";
import type { AnalyzedDocument } from "./blocks.js";
import type { RelationshipsEditor, SourceMedia } from "./emit.js";
import type { ResolvedPlan } from "./plan.js";
import type { TemplatePlanError, TemplatePlanSourceHeaders } from "./types.js";
export type HeaderKind = "first" | "default" | "even";
export type HeaderFamily = "header" | "footer";
type LeftOut = TemplatePlanSourceHeaders["leftOut"];
/** A source header or footer part, read. */
export type SourcePart = {
    path: string;
    root: XmlElement;
    relationships: RelationshipMap;
    /** Its top-level blocks a copy carries: every one that refers to no
     *  embedded object other than a picture. */
    blocks: XmlElement[];
    /** Top-level blocks a copy cannot carry. */
    unsupported: number;
    /** The texts of the carried blocks' paragraphs, tables' included. */
    texts: string[];
};
/** One output header or footer that takes a source part's content: the
 *  template's part it is appended to, or null where a new part holds it. */
export type HeaderWrite = {
    family: HeaderFamily;
    kind: HeaderKind;
    source: SourcePart;
    templatePath: string | null;
    /** The output section a later section's content goes to: a new part
     *  that section alone names. Absent for the content every section shows. */
    section?: number;
};
/** The texts of a part's paragraphs as the reader reads them: field
 *  results kept, instructions left out. */
export declare const partParagraphTexts: (root: XmlElement) => string[];
/** Whether a part shows a page number: it holds a PAGE field. */
export declare const showsPageNumber: (root: XmlElement) => boolean;
/** The first section's properties: the first a paragraph ends, else the body's. */
export declare const firstSectionOf: (body: XmlElement) => XmlElement | null;
/**
 * The relationship ids every section of the output names for one family,
 * by kind: the output's sections are built from the template's last one,
 * which names its own and takes on those the sections before it named.
 */
export declare const outputReferences: (body: XmlElement, family: HeaderFamily, 
/** The section the output is built from; left out, the last. */
base?: XmlElement | null) => Map<HeaderKind, string>;
/**
 * The section of a template the output is built from: the one a plan
 * names by its position, or the last. Null where the template has no such
 * section.
 */
export declare const baseSectionOf: (body: XmlElement, index: number | undefined) => XmlElement | null;
/** The part a header or footer relationship of the main document points to. */
export declare const familyPathOf: ({ pkg }: AnalyzedDocument, family: HeaderFamily, id: string) => string | null;
/** Whether a document's settings give even pages headers of their own. */
export declare const evenPagesDiffer: ({ pkg, }: AnalyzedDocument) => Promise<Result<boolean, TemplatePlanError>>;
/** A part of a document read with its relationships; null when absent. */
export declare const readFamilyPart: (document: AnalyzedDocument, path: string | null) => Promise<Result<SourcePart | null, TemplatePlanError>>;
/** The sections of a body in order: the properties each section-ending
 *  paragraph holds, then the body's own. */
export declare const sectionsOf: (body: XmlElement) => XmlElement[];
/**
 * Where the content of the source's headers and footers goes. A template
 * part that two kinds share takes it only when every kind it serves takes
 * the same content; the others are left out and counted.
 */
export declare const plannedHeaderWrites: (source: AnalyzedDocument, template: AnalyzedDocument, 
/** For each output section after the first, the index of the source
 *  section it starts with. */
starts?: readonly number[], 
/** The template section the output is built from; left out, the last. */
base?: XmlElement | null) => Promise<Result<{
    writes: HeaderWrite[];
    leftOut: LeftOut;
}, TemplatePlanError>>;
/**
 * The sections after the first that show a header or footer of their own:
 * for the other pages or even pages, a part with text (or a picture, a
 * field) other than the section before it shows there. Read for a manifest,
 * so a plan can keep such a section a section of its own.
 */
export declare const sectionsWithOwnHeaders: (document: Pick<AnalyzedDocument, "pkg">, body: XmlElement) => Promise<Result<Set<number>, TemplatePlanError>>;
/** The source paragraphs whose section the output keeps, in order. */
export declare const keptSectionEnds: (resolved: ResolvedPlan) => (XmlElement | null)[];
/** The source section each output section after the first starts with:
 *  the one after the section its preceding section-ending paragraph ends.
 *  `ends` are the source paragraphs whose section the output keeps. */
export declare const outputSectionStarts: (source: AnalyzedDocument, ends: readonly (XmlElement | null)[]) => number[];
/** What a copy needs of the output: where its relationships go, how a
 *  picture's part is added, and the next free drawing id. */
export type CopyTarget = {
    relationships: RelationshipsEditor;
    addMedia: (sourcePath: string, media: SourceMedia) => string;
    nextDrawingId: () => number;
    /** Reads a part of the source package; null when it holds none. */
    readSourceBytes: (path: string) => Promise<Uint8Array | null>;
    /** The source path a relationship target of `fromPart` names. */
    resolveSourceTarget: (fromPart: string, target: string) => string;
    /** Whether the output defines a style of this id. */
    hasStyle: (styleId: string) => boolean;
};
/** How a copy treats the ids of what it copies. */
export type CopyIds = {
    /** Keep the paragraphs' own ids (`w14:paraId`, `w14:textId`): parts
     *  that refer to them come along. */
    keepParagraphIds?: boolean;
    /** The id the copied block itself takes (`w:id` of a comment). */
    blockId?: (id: string) => string;
};
/**
 * The carried blocks of a source header or footer, re-homed for an output
 * part: relationships re-made in that part's relationships (pictures with
 * their parts), drawing ids renumbered, bookmarks and comment marks left
 * out. A block whose picture cannot be read is counted as not carried.
 */
export declare const copyPartContent: (part: SourcePart, target: CopyTarget, ids?: CopyIds, blocks?: readonly XmlElement[]) => Promise<{
    markup: string;
    unsupported: number;
}>;
/**
 * Checks the output's headers and footers against what the source's give
 * them: each that takes a source part's content reads as the template's
 * (nothing where a new part holds it) followed by that content.
 */
export declare const verifyCarriedHeaders: ({ source, template, output, starts, base, }: {
    source: AnalyzedDocument;
    template: AnalyzedDocument;
    output: AnalyzedDocument;
    starts?: readonly number[];
    /** The template section the output is built from; null for the last. */
    base?: XmlElement | null;
}) => Promise<Result<{
    report: TemplatePlanSourceHeaders;
    mismatched: string[];
}, TemplatePlanError>>;
export {};
