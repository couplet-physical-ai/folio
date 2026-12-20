/**
 * The markup of what a resolved plan places: paragraphs, tables and notes
 * rebuilt from source content in the template's own spelling. Text, tabs,
 * breaks, note references, links and stated emphasis travel; fonts, sizes,
 * colours and direct paragraph formatting stay behind.
 */
import { Result } from "better-result";
import type { RelationshipMap } from "../../../types/document.js";
import { type XmlElement } from "../../xmlParser.js";
import type { AnalyzedDocument, AnalyzedNote } from "./blocks.js";
import { type BookmarkWrap } from "./builders.js";
import { type ExpectedSegment, type PieceOrigin, type ResolvedParagraph, type SignatureContext } from "./plan.js";
import { type AtomLink, type StoryField } from "./story.js";
import { TemplatePlanError } from "./types.js";
import { type PartPrefixes } from "./xml.js";
export type RelationshipsEditor = {
    path: string;
    add: (relationship: {
        type: string;
        target: string;
        external: boolean;
    }) => string;
    /** The part's markup with the added relationships, or null when none were added. */
    xml: () => string | null;
};
/**
 * An editor over a relationships part that may not exist yet. Null when the
 * part exists and its root is not a relationships root.
 */
export declare const createRelationshipsEditor: (path: string, existing: string | null) => RelationshipsEditor | null;
export type TemplateCharacterStyles = {
    hyperlink: string | null;
    footnoteReference: string | null;
    endnoteReference: string | null;
    footnoteText: string | null;
    endnoteText: string | null;
    commentReference: string | null;
};
/** The template styles conventional marks and note text are written with. */
export declare const templateCharacterStyles: (template: Pick<AnalyzedDocument, "styles">) => TemplateCharacterStyles;
export type NoteKind = "footnote" | "endnote";
/** A picture or embedded part of the source, read ahead so the emit stays
 *  synchronous, with the relationship type it is reached by. */
export type SourceMedia = {
    bytes: Uint8Array;
    extension: string;
    relationshipType: string;
};
export type EmitShared = {
    styles: TemplateCharacterStyles;
    /** The source relationships of each part pieces come from. */
    sourceRelationships: Record<PieceOrigin, RelationshipMap>;
    /** Source media by the package path it is stored at. */
    sourceMedia: ReadonlyMap<string, SourceMedia>;
    resolveSourceTarget: (origin: PieceOrigin, target: string) => string;
    /** The new id of a source note; allocates one the first time a note is met. */
    noteId: (kind: NoteKind, sourceId: string) => number;
    /** Register a media part of the output and return its absolute target. */
    addMedia: (sourcePath: string, media: SourceMedia) => string;
    nextDrawingId: () => number;
    /** A fresh id for a tracked change the output carries. */
    nextRevisionId: () => number;
    /**
     * The output id a source comment mark is written with, or null when the
     * output does not carry it: a comment whose reference is not placed, or
     * a range whose other end is not.
     */
    commentId?: (mark: {
        kind: "start" | "end" | "reference";
        id: string;
    }) => string | null;
    /** The output bookmark a kept internal link of the source leads to, by
     *  the source bookmark's name; null where the link is not kept. */
    linkAnchor?: (name: string) => string | null;
    /** The fields of the source's main story: a legacy form field whose
     *  result the output places whole is written as the field again. */
    sourceFields?: readonly StoryField[];
    /** Whether the output defines a style of this id: a style reference in
     *  the text of a moved object (a text box) to one it lacks is left out. */
    hasStyle?: (styleId: string) => boolean;
    /** The style a source table keeps its look with where the plan gives it
     *  none of the template's; null writes it with none. */
    sourceTableStyle?: (table: XmlElement) => string | null;
};
export type EmitContext = EmitShared & {
    prefixes: PartPrefixes;
    relationships: RelationshipsEditor;
};
export type LinkAddress = {
    url: string;
    anchor: string | null;
};
/**
 * The external address a link leads to, or null for a link the output cannot
 * carry: one to a bookmark of the source, or one whose relationship is
 * missing or does not name an external address.
 */
export declare const linkAddress: (link: AtomLink | null, relationships: RelationshipMap) => LinkAddress | null;
/** One string per address, for comparing what a link leads to. */
export declare const linkAddressKey: (address: LinkAddress | null) => string;
/**
 * A WordprocessingML subtree re-spelled under `prefix`. Elements and
 * attributes of other namespaces are left out: this copies structure such as
 * a table grid, never content.
 */
export declare const wSubtreeXml: (element: XmlElement, prefix: string) => string;
type RunsResult = Result<string, TemplatePlanError>;
/** A control's properties as the output writes them. */
export declare const controlPropertiesXml: (properties: XmlElement, w: string) => string;
/** The runs of a segment list, references written as complex REF fields. */
export declare const segmentsRunsXml: (segments: readonly ExpectedSegment[], context: EmitContext, instructionOf: (segment: ExpectedSegment) => string | null) => RunsResult;
export type ParagraphEmit = {
    paragraph: ResolvedParagraph;
    bookmark: BookmarkWrap | undefined;
    instructionOf: (segment: ExpectedSegment) => string | null;
    /** Whether the paragraph's style binds a list that `numbering: null` must cancel. */
    styleBindsList: boolean;
    /** The `w:sectPr` of the section the paragraph is the last of, or null. */
    sectionXml: string | null;
};
/** Runs of a placed paragraph, inside its bookmark when it is a reference target. */
export declare const paragraphContentXml: ({ paragraph, bookmark, instructionOf }: ParagraphEmit, context: EmitContext) => RunsResult;
/** A whole `w:p` for a placed source paragraph. */
export declare const paragraphXml: (emit: ParagraphEmit, context: EmitContext) => RunsResult;
export type TableEmit = {
    table: XmlElement;
    /** A table style of the template, or null to keep the source's own borders. */
    styleId: string | null;
    paragraphOf: (element: XmlElement) => RunsResult;
    /** The width the plan lays the table out at, in twentieths of a point;
     *  null keeps the source's. */
    width?: number | null;
};
/**
 * A source table rebuilt: its grid, spans and merges, with every cell
 * paragraph placed like a body paragraph. Without a template table style the
 * source's borders are kept so the grid stays visible, and the fill of its
 * cells with them: a header row, the colours of a legend. The look its own
 * table style gives it goes with it as a style (`sourceTableStyle`).
 */
export declare const tableXml: ({ table, styleId, paragraphOf, width }: TableEmit, context: EmitContext) => RunsResult;
export type NoteEmit = {
    kind: NoteKind;
    id: number;
    note: AnalyzedNote;
    /** Styles of the source, to read what the note's runs state. */
    source: SignatureContext;
    /** The fields of the source notes part. */
    fields: readonly StoryField[];
};
/** A source note under its new id, its paragraphs in the template's note style. */
export declare const noteXml: ({ kind, id, note, source, fields }: NoteEmit, context: EmitContext) => RunsResult;
export {};
