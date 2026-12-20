/**
 * One reader for the inline content of a paragraph, shared by the analysis,
 * the run transfer and the verification, so all three agree on what a block's
 * text is and where an offset into it lands.
 */
import type { ParagraphNumberingOverride } from "@stll/docx-core/model";
import { type XmlElement } from "../../xmlParser.js";
/**
 * Whether an object of a paragraph is a drawn shape fixed to the page: a
 * single shape without a picture and without text of its own (a rule, a
 * dot, a line), floating, with its horizontal place counted from the page
 * or a margin. Such a mark belongs to the layout of the page it was drawn
 * on: when the text around it is set anew it stands where that page had it.
 * A picture, a text box, a group, a chart, an inline drawing and a shape
 * that follows its column, character or paragraph are none.
 */
export declare const isPageShape: (object: XmlElement) => boolean;
/** The mark a footnote or endnote reference leaves in a block's text. */
export declare const NOTE_REFERENCE_MARK = "\uFFFC";
export type AtomKind = "text" | "tab" | "lineBreak" | "pageBreak" | "noBreakHyphen" | "softHyphen" | "symbol" | "footnoteReference" | "endnoteReference" | "selfNumber"
/** A legacy form field that shows its box or list without a result: the
 *  field itself, with its form data, is the content. */
 | "formField"
/** A field that shows no result and is kept as its code: a contents
 *  entry (`TC`), a macro button whose code holds its display text. */
 | "codeField" | "object"
/** No reading yields it: the piece a plan that keeps comments places
 *  for a paragraph's comment mark (`ParagraphRead.commentMarks`). */
 | "commentMark";
export type AtomLink = 
/** A link through a relationship; `anchor` is the fragment its element adds. */
{
    kind: "relationship";
    relationshipId: string;
    anchor: string | null;
} | {
    kind: "url";
    url: string;
    anchor: string | null;
}
/** A link to a bookmark of the same document. */
 | {
    kind: "anchor";
    anchor: string;
};
/** A piece of inline content with the text it contributes to its block. */
export type InlineAtom = {
    kind: AtomKind;
    text: string;
    /** `w:rPr` of the run the atom came from. */
    runProperties: XmlElement | null;
    link: AtomLink | null;
    /** The run child itself: the note reference, symbol, break or object. */
    element: XmlElement | null;
    /** Fields whose result the atom is part of, outermost first. */
    fields: readonly number[];
    /** The code of the field a `selfNumber` or `formField` atom stands for. */
    instruction?: string;
    /** The form data (`w:ffData`) of the field a `formField` atom stands for. */
    formData?: XmlElement;
    /** The comment mark a `commentMark` piece stands for. */
    comment?: {
        kind: "start" | "end" | "reference";
        id: string;
    };
    /** The tracked change the atom is part of, in a reading that keeps them. */
    revision?: AtomRevision;
    /**
     * The properties (`w:sdtPr`) of the checkbox content control the atom is
     * the mark of: the box a reader ticks. Without them the mark is a plain
     * character.
     */
    checkbox?: XmlElement;
    /**
     * The content control among runs the atom is part of (other than a
     * checkbox): its properties, and the whole text of its content, which a
     * writer that places all of it wraps in the control again.
     */
    control?: AtomControl;
};
/** A content control among runs, shared by the atoms of its content. */
export type AtomControl = {
    properties: XmlElement;
    text: string;
};
/**
 * A tracked change an atom is part of, as a reading that keeps revisions
 * reports it. An inserted atom is content like any other with this tag. A
 * deleted one is a text atom without text: it takes no place in the text
 * the document reads with its changes accepted, and holds what was deleted
 * in `deleted` (a tab as `\t`, a line break as `\n`, a paragraph mark as
 * the private character a keeping reading carries it as). An inserted
 * paragraph mark is a text atom without text at the end of its paragraph,
 * tagged `mark`.
 */
export type AtomRevision = {
    kind: "ins" | "del";
    author: string;
    date: string | null;
    deleted?: string;
    mark?: true;
    /**
     * The insertion a deletion sits in: text one hand inserted and another
     * deleted again. It reads in neither view and is on record in both.
     */
    within?: {
        author: string;
        date: string | null;
    };
};
/** Whether a field kind is kept as its code when it caches no result. */
export declare const isCodeOnlyField: (kind: string) => boolean;
/** Whether a field kind prints a number of its own and caches no text. */
export declare const isSelfNumberingField: (kind: string) => boolean;
export type StoryField = {
    /** Position among the fields of the story, in begin order. */
    index: number;
    instruction: string;
    kind: string;
    result: string;
    /** Text offset in the block the result starts at; -1 before a result starts. */
    resultStart: number;
    /** Paragraph ordinal within the story the field begins in. */
    paragraphOrdinal: number;
    /** Paragraph ordinal the field ends in; the begin's until the end is seen. */
    endParagraphOrdinal: number;
    /** Whether both ends were seen. */
    closed: boolean;
    /** Whether the field sits in the code of another field. */
    nestedInCode: boolean;
    /** The form data (`w:ffData`) of a legacy form field's begin. */
    formData?: XmlElement;
};
/** Legacy form fields: a text box, a check box, a drop-down list. */
export declare const FORM_FIELDS: ReadonlySet<string>;
/** Whether a field is a legacy form field that carries its form data. */
export declare const isFormField: (field: StoryField) => boolean;
type OpenField = {
    field: StoryField;
    phase: "code" | "result";
};
/** Field and revision state that outlives one paragraph of a story. */
export type StoryState = {
    fields: StoryField[];
    open: OpenField[];
    paragraphOrdinal: number;
    comments: number;
    trackedChanges: number;
    formattingRevisions: number;
    /** Field separators and ends met with no field open to take them. */
    strayFieldEnds: number;
    /**
     * Whether inline insertions and deletions are read as tagged atoms. Left
     * out, an insertion reads as plain content and a deletion is skipped.
     */
    keepsRevisions: boolean;
    /**
     * Revisions a keeping reading could not tag: one inside another, deleted
     * content that is no text, a change inside a drawing or an equation.
     */
    untaggedRevisions: number;
};
export declare const createStoryState: (options?: {
    keepsRevisions?: boolean;
}) => StoryState;
/** A bookmark start, with how many atoms of its paragraph come before it. */
/**
 * Close a story at its end: a field still open there never closes, and must
 * not swallow the text of the story read next with the same state.
 */
export declare const endStory: (state: StoryState) => void;
export type ParagraphBookmark = {
    name: string;
    id: string;
    atomIndex: number;
};
/** A bookmark end, with how many atoms of its paragraph come before it. */
export type ParagraphBookmarkEnd = {
    id: string;
    atomIndex: number;
};
/**
 * A mark of a comment in a paragraph: where its range starts or ends, or
 * the reference that shows it, with how many atoms come before it. The
 * link is the one the content around the mark sits in.
 */
export type ParagraphCommentMark = {
    kind: "start" | "end" | "reference";
    id: string;
    atomIndex: number;
    link: AtomLink | null;
};
export type ParagraphRead = {
    element: XmlElement;
    ordinal: number;
    styleId: string | null;
    /** The language the paragraph mark states (`w:pPr/w:rPr/w:lang`), or null. */
    language: string | null;
    numPr: ParagraphNumberingOverride | undefined;
    paraId: string | null;
    outlineLevel: number | null;
    atoms: InlineAtom[];
    text: string;
    /** Indices into `StoryState.fields` of the fields beginning here. */
    fieldIndices: number[];
    /** Fields of earlier paragraphs still open where this one starts. */
    openFieldsAtStart: number;
    bookmarks: ParagraphBookmark[];
    bookmarkEnds: ParagraphBookmarkEnd[];
    /** Comment marks, in document order. */
    commentMarks: ParagraphCommentMark[];
    inlineObjects: number;
    /** How many of them are drawn shapes fixed to the page. */
    pageShapes: number;
    /** Names of content the reader has no text for and the transfer cannot carry. */
    unsupported: string[];
    hasSectionBreak: boolean;
    /** `w:pageBreakBefore` as the paragraph itself states it; null when it does not. */
    pageBreakBefore: boolean | null;
    /** `w:jc` as the paragraph itself states it, or null. */
    alignment: string | null;
    /** The space in front and behind (`w:spacing`) the paragraph itself
     *  states, in twentieths of a point; null for a side it does not state. */
    spacing: {
        before: number | null;
        after: number | null;
    };
    /** The sides of `w:ind` the paragraph itself states, in twentieths of a
     *  point: where its lines start, and what its first line adds to that
     *  (negative for a hanging indent). Null for a side it does not state. */
    indent: {
        left: number | null;
        firstLine: number | null;
    };
    /** Whether the paragraph states an indent in characters, which stands
     *  over the measured one and cannot be given in twentieths of a point. */
    indentInCharacters: boolean;
    /** Whether the paragraph mark is a tracked insertion or deletion. */
    hasTrackedMark: boolean;
    /** Whether the paragraph's mark is hidden (`w:vanish` on the mark): the
     *  paragraph runs on into the next on screen, or vanishes when its text
     *  is hidden too. */
    markHidden: boolean;
};
/** An on/off property as its element states it; null without the element. */
export declare const toggleOf: (element: XmlElement | null) => boolean | null;
/** Read one `w:p`, advancing the story's field and revision state. */
export declare const readParagraph: (element: XmlElement, state: StoryState) => ParagraphRead;
export type StoryBlockVisitor = {
    paragraph: (element: XmlElement, depth: number) => void;
    /** Return the walker for the table's cells; called before its rows are read. */
    tableStart: (element: XmlElement, depth: number) => void;
    cellStart: (row: number, col: number) => void;
    tableEnd: (element: XmlElement) => void;
    /** A block-level element the walk does not read. */
    unread: (element: XmlElement) => void;
    /** A tracked insertion, deletion or move of a block, row or cell. */
    tracked: (element: XmlElement) => void;
    /**
     * A bookmark end between blocks, rows or cells: the bookmark ends behind
     * the paragraph read last.
     */
    bookmarkEnd?: (element: XmlElement) => void;
};
/**
 * Visit the blocks under a story container (`w:body`, `w:tc`, a note, a
 * header) in document order. Block content controls are read through.
 */
export declare const walkBlocks: (container: XmlElement, visitor: StoryBlockVisitor, depth?: number) => void;
export {};
