import type { Node as PMNode } from "prosemirror-model";
import type { NumberingMap } from "../docx/numberingParser.js";
import { type RunStyleResolver } from "../prosemirror/runStyleFormatting.js";
import { type CleanBlockText } from "./clean-text.js";
import { type NoteReferenceLabels } from "./note-references.js";
import type { FolioAIBlock, FolioAIBlockStructuralBoundary, FolioAIEditSnapshot, FolioAITextRangeHandle } from "./types.js";
/** @internal Numbering references collected during the snapshot's document walk. */
export declare const numberingReferenceKeysOf: (snapshot: FolioAIEditSnapshot) => readonly string[];
/** @internal Tables collected during the snapshot's document walk. */
export declare const storyTablesOf: (snapshot: FolioAIEditSnapshot) => readonly FolioStoryTable[];
/** @internal The immutable ProseMirror document that produced this snapshot. */
export declare const sourceDocumentOf: (snapshot: FolioAIEditSnapshot) => PMNode;
/**
 * @internal The document that produced this snapshot, or `undefined` for a
 * snapshot built by hand rather than read from one.
 */
export declare const recordedSourceDocumentOf: (snapshot: FolioAIEditSnapshot) => PMNode | undefined;
/** @internal Style context that produced the snapshot's authored run properties. */
export declare const styleResolverOf: (snapshot: FolioAIEditSnapshot) => RunStyleResolver | null;
/**
 * Derive a comparison-only view with concrete numbering references rebound.
 * Rebuild from the remapped source document so blocks, anchors, table nodes,
 * and operation templates retain one canonical set of numbering references.
 */
export declare const remapFolioAIEditSnapshotNumberingReferences: (snapshot: FolioAIEditSnapshot, numIdMap: ReadonlyMap<number, number>) => FolioAIEditSnapshot;
/**
 * Detach external hyperlink relationship ids before copying a story into a
 * different package. The serializer allocates relationship ids for the
 * receiving part; bookmark targets remain package-local and are refused.
 */
export declare const detachFolioAIEditSnapshotExternalHyperlinks: (snapshot: FolioAIEditSnapshot) => FolioAIEditSnapshot | null;
type RemapFolioAIEditSnapshotStyleReferencesOptions = {
    snapshot: FolioAIEditSnapshot;
    styleIdMap: ReadonlyMap<string, string>;
    /**
     * Styles the snapshot names but its own package never defines while the
     * destination does. Each reference is dropped rather than kept, so it
     * cannot take on the destination's unrelated definition.
     */
    clearedStyleIds?: ReadonlySet<string>;
    defaultParagraphStyleId: string | undefined;
    importedStyleResolver: RunStyleResolver | null;
    reconcileAuthoredFormatting?: boolean;
};
/** Rebind imported style identifiers while retaining the source formatting context. */
export declare const remapFolioAIEditSnapshotStyleReferences: ({ snapshot, styleIdMap, clearedStyleIds, defaultParagraphStyleId, importedStyleResolver, reconcileAuthoredFormatting, }: RemapFolioAIEditSnapshotStyleReferencesOptions) => FolioAIEditSnapshot;
export declare const normalizeFolioAIBlockText: (text: string) => string;
/**
 * Whether a block carries text a reader would see.
 *
 * The snapshot holds every paragraph, blank ones included: an empty cell is
 * part of a table's shape, an empty row is a row, and a comparison that cannot
 * address them cannot describe what changed around them. A reading surface
 * wants the opposite — a model shown a document should see its content, not a
 * line per blank paragraph.
 *
 * So the two needs are split here rather than in the walk: the snapshot is
 * complete, and every surface that reads it for a person or a model states
 * that it wants content by calling this. One helper, so "what counts as
 * content" has a single answer; five inline emptiness checks would drift.
 */
export declare const isFolioAIContentBlock: ({ text, }: Pick<FolioAIBlock, "text">) => boolean;
/**
 * The block that content appended to the end of a story hangs from: the last
 * paragraph at body level.
 *
 * Not simply the last block. A story's last block is often inside a table, and
 * a paragraph cannot be appended after one: the insertion escapes to the
 * table's boundary, where the block it was anchored to is not adjacent to it
 * and its paragraph mark ends a different container's paragraph. Neither
 * container-edge rule then applies and the addition cannot be rejected
 * cleanly.
 *
 * A body may validly end with a table immediately before its final section
 * properties. Such a story has no body paragraph to anchor to, so this returns
 * `null`; callers that can place a peer beside the table use its outer boundary
 * instead.
 */
export declare const trailingBodyBlockId: ({ blocks, }: FolioAIEditSnapshot) => string | null;
export declare const hashFolioAIBlockText: (text: string) => string;
/**
 * The identity of a block's text: what a snapshot anchor records, and what an
 * engine compares an anchor or a precondition against. Whitespace runs collapse
 * and the ends trim, so a block reads the same however its spaces were typed.
 */
export declare const hashFolioAIBlockContent: (text: string) => string;
/**
 * Canonical public projection of the clean view's inline structure.
 *
 * A field boundary stays internal: it marks text the reader already sees, so it
 * belongs to range resolution rather than to a block's published structure. A
 * note reference is published: its marker reads like text, and a reader has to
 * be able to tell it is not.
 */
export declare const projectFolioAIBlockStructuralBoundaries: ({ structuralBoundaries, }: Pick<CleanBlockText, "structuralBoundaries">) => readonly FolioAIBlockStructuralBoundary[];
/** Stable precondition fingerprint for a block's zero-width structure. */
export declare const hashFolioAIBlockStructuralBoundaries: (cleanBlock: Pick<CleanBlockText, "structuralBoundaries">) => string;
type CreateFolioAITextRangeHandleOptions = {
    blockId: string;
    text: string;
    startOffset: number;
    endOffset: number;
};
export declare const createFolioAITextRangeHandle: ({ blockId, text, startOffset, endOffset, }: CreateFolioAITextRangeHandleOptions) => FolioAITextRangeHandle | null;
/**
 * True for a `tableRow` marked `hidden` (OOXML `w:trPr/w:hidden` — Word never
 * renders the row). Nothing inside such a row may surface its text to the
 * AI/agent snapshot: an attacker DOCX could otherwise smuggle prompt-injection
 * instructions into a row that no human ever sees. The walk skips the row's
 * whole subtree, so a table nested inside a hidden row is hidden with it.
 */
export declare const isHiddenTableRow: (node: PMNode) => boolean;
/**
 * The marker every footnote/endnote reference of a story reads as: numbered in
 * reading order over the blocks {@link createFolioAIEditSnapshot} reads (a
 * hidden row's references are as absent as its text), so the applier, the
 * range resolvers and the snapshot all read the same text.
 *
 * The story is numbered on the first label asked for, not here: a reader
 * whose walk meets no reference (most documents, and every revision-stats
 * read) never pays for a second walk of the story.
 */
export declare const collectNoteReferenceLabels: (doc: PMNode) => NoteReferenceLabels;
/**
 * @internal The markers a comparison reads a revised story's references as:
 * each note the base story references keeps the base's marker, and a note
 * only the revised story references is numbered after them.
 *
 * Each story's own reading-order numbering would renumber every later marker
 * of the revised story as soon as a reference is added or removed before it,
 * and a text comparison would then read a reference both stories keep as an
 * edit of it. Numbering the revised story on from the base keeps a kept
 * reference's marker identical, and makes a reference the comparison brings
 * write the marker the base story (which the edits resolve against) gives it.
 */
export declare const alignedNoteReferenceLabels: (base: PMNode, revised: PMNode) => NoteReferenceLabels;
/**
 * @internal The same snapshot with every note reference read through `labels`
 * rather than the story's own numbering. Only the text and structural
 * boundaries can change: block ids, anchors and the source document do not.
 */
export declare const relabelFolioAIEditSnapshotNoteReferences: (snapshot: FolioAIEditSnapshot, labels: NoteReferenceLabels) => FolioAIEditSnapshot;
/** One table of a story, numbered the way {@link createFolioAIEditSnapshot} numbers it. */
export type FolioStoryTable = {
    /** Document-order index over every table, nested ones included. */
    index: number;
    /** The table node's position in the story document. */
    start: number;
    node: PMNode;
};
/**
 * Every table of one story in document order, nested tables included and
 * hidden rows' subtrees excluded.
 *
 * Uses the same traversal classification as the snapshot's integrated census,
 * so both surfaces skip and number the same nodes in the same order.
 */
export declare const folioStoryTables: (doc: PMNode) => FolioStoryTable[];
export declare const createFolioAIEditSnapshot: (doc: PMNode) => FolioAIEditSnapshot;
/** @internal Use for an EditorState that owns the document's style resolver. */
export declare const createFolioAIEditSnapshotWithStyleResolver: (doc: PMNode, styleResolver: RunStyleResolver | null, numbering?: NumberingMap | null) => FolioAIEditSnapshot;
type CreateReviewerSnapshotOptions = {
    doc: PMNode;
    styleResolver: RunStyleResolver | null;
    numbering: NumberingMap | null;
    /** Paragraph ids minted when the document was opened, read as positional. */
    positionalParaIds: ReadonlySet<string>;
};
/** @internal A reviewer's snapshot of a state that owns its style resolver. */
export declare const createReviewerSnapshot: ({ doc, styleResolver, numbering, positionalParaIds, }: CreateReviewerSnapshotOptions) => FolioAIEditSnapshot;
export {};
