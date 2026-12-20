/**
 * A template plan checked against its source and template and resolved into
 * what the output must hold: per output paragraph the expected text and
 * emphasis, derived from the source blocks alone. The writer emits it and the
 * verifier compares the written package against it.
 */
import { Result } from "better-result";
import { type XmlElement } from "../../xmlParser.js";
import { type AnalyzedBlock, type AnalyzedDocument } from "./blocks.js";
import { type BookmarkWrap } from "./builders.js";
import { type Emphasis } from "./emphasis.js";
import type { StoryOrigin } from "./resources.js";
import type { AtomKind, AtomLink, InlineAtom, ParagraphCommentMark, ParagraphRead, StoryField } from "./story.js";
import { type TemplatePlan, type TemplatePlanAlignment, TemplatePlanError, type TemplatePlanIndent, type TemplatePlanOmitReason, type TemplatePlanReference, type TemplatePlanSection, type TemplatePlanSpacing } from "./types.js";
export type ExpectedPiece = {
    kind: AtomKind;
    text: string;
    /** The emphasis the piece states over its paragraph's style. */
    signature: string;
    link: AtomLink | null;
    /** The source atom, for what only the source can supply: notes, objects, symbols. */
    atom: InlineAtom | null;
    /** The part the atom was read from: the main document or a notes part. */
    origin: PieceOrigin;
};
export type PieceOrigin = StoryOrigin;
export type ExpectedSegment = {
    kind: "piece";
    piece: ExpectedPiece;
} | {
    kind: "reference";
    reference: TemplatePlanReference;
    pieces: ExpectedPiece[];
    replacedText: string;
};
export type NumberingMint = {
    key: string;
    numId: number;
    /** The template list the instance copies its level overrides from. */
    baseNumId: number;
    abstractNumId: number;
    /** The number each restarted level begins with. */
    starts: Map<number, number>;
};
/** A list of the source the output carries, under its new instance id. */
export type CarriedSourceList = {
    sourceNumId: number;
    numId: number;
};
export type ResolvedNumbering = {
    kind: "style";
} | {
    kind: "none";
} | {
    kind: "direct";
    numId: number;
    ilvl: number;
};
export type ResolvedPart = {
    block: AnalyzedBlock;
    strippedPrefix: string;
    /** Drawn shapes fixed to the page the part is written without. */
    droppedPageShapes: number;
    /** The lead a slot dropped off the part and the template paragraph that
     *  shows the field, or null. */
    droppedLead: {
        text: string;
        shownByTemplateBlockId: string;
    } | null;
    /** The automatic label written as text before the part, or null. */
    labelAsText: string | null;
};
/** A tab stop as the output writes it: `alignment` is `clear` for a stop
 *  of the style the paragraph clears. */
export type ResolvedTabStop = {
    position: number;
    alignment: string;
    leader?: string;
};
export type ResolvedParagraph = {
    parts: ResolvedPart[];
    /** A paragraph style of the template; null leaves the paragraph unstyled. */
    styleId: string | null;
    numbering: ResolvedNumbering;
    segments: ExpectedSegment[];
    /** The label written as text the paragraph opens with: its leading
     *  segments and their text. A bookmark on the paragraph starts behind it,
     *  where the source's started behind its automatic label. */
    writtenLabel: {
        segments: number;
        text: string;
    } | null;
    text: string;
    /** One signature per UTF-16 unit of `text`. */
    signatures: string[];
    inlineObjects: number;
    placement: "body" | "nested" | "slot";
    /** Whether the paragraph starts on a new page. */
    pageBreakBefore: boolean;
    /** Whether the paragraph is kept with the one after it. */
    keepNext: boolean;
    /** The paragraph's own indent, or null. */
    indent: TemplatePlanIndent | null;
    /** The paragraph's own tab stops, those that clear a stop of its style
     *  included, by position; or null. */
    tabStops: readonly ResolvedTabStop[] | null;
    /** The paragraph's own alignment, or null. */
    alignment: TemplatePlanAlignment | null;
    /** The paragraph's own outline level (0 for level 1), or null. */
    outlineLevel: number | null;
    /** The paragraph's own space in front and behind, or null. */
    spacing: TemplatePlanSpacing | null;
    /** The section the paragraph is the last of, or null. */
    endsSection: TemplatePlanSection | null;
};
export type ResolvedItem = {
    kind: "template";
    block: AnalyzedBlock;
}
/**
 * An empty paragraph the writer adds, in no plan: between two tables that
 * would otherwise stand next to each other and read as one, and after a
 * table that would end the body.
 */
 | {
    kind: "separator";
} | {
    kind: "paragraph";
    paragraph: ResolvedParagraph;
} | {
    kind: "table";
    block: AnalyzedBlock;
    styleId: string | null;
    /** The width the plan lays the table out at; null keeps the source's. */
    width: number | null;
    /** The resolved paragraph of each nested `w:p`. */
    cells: Map<XmlElement, ResolvedParagraph>;
} | {
    kind: "slot";
    templateBlock: AnalyzedBlock;
    paragraph: ResolvedParagraph;
};
export type ResolvedSlot = {
    templateBlock: AnalyzedBlock;
    paragraph: ResolvedParagraph;
};
/**
 * The run of a paragraph that holds the separator of the field the
 * paragraph begins and leaves open: what follows it is the start of a result
 * that goes on in later paragraphs. A field the paragraph both begins and
 * ends (a page number in front of a table of contents) is not that field.
 * Null when no one field is left open with its result begun, in runs of the
 * paragraph itself.
 */
export declare const fieldSeparatorRun: (paragraph: XmlElement) => XmlElement | null;
/**
 * The run that ends the field left open in front of a paragraph: the first
 * end that closes no field the paragraph began. Null when the paragraph
 * does not end it in runs of its own.
 */
export declare const openFieldEndRun: (paragraph: XmlElement) => XmlElement | null;
export type ResolvedPlan = {
    items: ResolvedItem[];
    /** Slots that sit inside a kept template table. */
    nestedSlots: ResolvedSlot[];
    /** Paragraphs of kept template tables written without their text. */
    emptied: AnalyzedBlock[];
    /** The output paragraph each placed source block ends up in. */
    byBlockId: Map<string, ResolvedParagraph>;
    omitted: Map<string, TemplatePlanOmitReason>;
    mints: NumberingMint[];
    /** The source's lists the output carries, in the order first named. */
    sourceLists: CarriedSourceList[];
    /** The bookmark of every paragraph a reference targets. */
    bookmarks: Map<ResolvedParagraph, BookmarkWrap>;
    /** The output bookmark a kept internal link points to, by the name of
     *  the source bookmark it pointed to. */
    linkAnchors: Map<string, string>;
    references: {
        reference: TemplatePlanReference;
        paragraph: ResolvedParagraph;
        target: ResolvedParagraph;
        replacedText: string;
        instruction: string;
    }[];
    freezeKinds: ReadonlySet<string>;
    keptTemplateBlocks: AnalyzedBlock[];
    /** The paragraphs kept tables of contents begin in, written without the
     *  entries they cache: each with the length of the text it keeps in front
     *  of the field's result. */
    emptiedContents: Map<AnalyzedBlock, number>;
    /** Kept paragraphs a table of contents ends in with text behind its end:
     *  written from behind that end. */
    contentsTails: Set<AnalyzedBlock>;
};
/**
 * Whether `label` reads as a manual list label: up to three leading words
 * ("Article", "§", "Annex No.") and one designator, a number, a roman numeral
 * or a letter with its brackets and punctuation; or a single bullet; or a
 * number whose parts stand apart (`1. 1.` for `1.1.`). This is the only text
 * a plan may have removed.
 */
export declare const isManualLabel: (label: string) => boolean;
/** Whether a block holds no text and no object. */
export declare const isBlankBlock: ({ block }: AnalyzedBlock) => boolean;
export type SignatureContext = Pick<AnalyzedDocument, "styles" | "defaultStyleId" | "defaultEmphasis" | "keptColors">;
/** A source as a plan reads it: with the colours it keeps, if any. */
export declare const withPlanColors: (document: AnalyzedDocument, plan: unknown) => AnalyzedDocument;
/**
 * The colours and run shadings of a document that mark part of its text:
 * each covering less than half of it. Read off the effective colour of
 * every run of the main story and of its footnotes and endnotes, styles
 * included.
 */
export declare const markingColorsOf: (document: AnalyzedDocument) => Set<string>;
export type ParagraphPiecesOptions = {
    read: ParagraphRead;
    /** Styles of the document the paragraph was read from. */
    context: SignatureContext;
    origin: PieceOrigin;
    /** The fields of the story the paragraph belongs to. */
    fields: readonly StoryField[];
    /** The emphasis the runs state theirs over: left out, the paragraph's
     *  own style's (what a run adds to it travels); given, the style of the
     *  paragraph it goes to (every run shows what the source shows). */
    over?: Emphasis;
};
/** The link a HYPERLINK field makes: its address and the place in it, if any. */
export declare const hyperlinkFieldLink: ({ instruction, kind, }: StoryField) => AtomLink | null;
/** The pieces of one source paragraph, each with the emphasis it states. */
export declare const paragraphPieces: ({ read, context: { styles, defaultStyleId, defaultEmphasis, keptColors }, origin, fields, over: target, }: ParagraphPiecesOptions) => ExpectedPiece[];
/**
 * A paragraph's pieces with a piece for each of its comment marks, in front
 * of the atom the mark stands before. Each piece holds no text.
 */
export declare const withCommentMarks: (pieces: readonly ExpectedPiece[], marks: readonly ParagraphCommentMark[]) => ExpectedPiece[];
/** The pieces of a segment list in order, reference results included. */
export declare const segmentPieces: (segments: readonly ExpectedSegment[]) => ExpectedPiece[];
/** The expected text and per-unit signatures of a piece list. */
export declare const piecesContent: (pieces: readonly ExpectedPiece[]) => {
    text: string;
    signatures: string[];
};
/**
 * Check `plan` against the analysed source and template and resolve it.
 * Every refusal the engine documents is decided here, before anything is written.
 */
export declare const resolvePlan: (source: AnalyzedDocument, template: AnalyzedDocument, plan: TemplatePlan) => Result<ResolvedPlan, TemplatePlanError>;
