/**
 * How a pending join reads: the paragraphs whose breaks are pending removal
 * run into the paragraph the join leaves once accepted. Both engines place a
 * block beside such a paragraph by this reading, the default one as its batch
 * runs and the canonical session against the document its batch read.
 */
import type { Node as PMNode } from "prosemirror-model";
import type { FolioDocumentOperation } from "../document-operations.js";
import type { NoteReferenceLabels } from "./note-references.js";
import type { FolioAIEditSkippedOperation } from "./types.js";
/**
 * Whether accepting every change removes the paragraph at `blockFrom` whole:
 * its paragraph mark and all of its text pending deletion (`cleanText`, the
 * accepted reading, is empty), or the table row or cell holding it pending
 * deletion. A reader lists such a paragraph as a blank block.
 *
 * Word keeps a paragraph whose mark is deleted joined to the next one: text
 * typed into it stays inserted there, and accepting runs it into the next
 * paragraph (or, in a deleted row, takes it away with the row). An operation
 * that asks for the paragraph to read something cannot get that without
 * rejecting the deletion, which is the reviewer's call, not a side effect.
 */
export declare const isPendingDeletion: (doc: PMNode, blockFrom: number, paragraph: PMNode, cleanText: string) => boolean;
/**
 * Whether a table row or cell holding the position `blockFrom` is pending
 * deletion, so accepting takes away everything in it, a paragraph put there
 * included.
 */
export declare const inDeletedTablePart: (doc: PMNode, blockFrom: number) => boolean;
export type PendingJoinBoundsOptions = {
    doc: PMNode;
    paragraphPos: number;
    noteReferences: NoteReferenceLabels;
    /**
     * Where paragraphs start that a batch's earlier operations write words
     * into (a merge's separator): as the batch runs they keep words, so a join
     * runs them into the paragraph it leaves.
     */
    wordsWritten?: ReadonlySet<number> | undefined;
    /**
     * The nearest gap before the paragraph where a batch's earlier operations
     * put one: as the batch runs it takes the words before it, so no join
     * reaches back across it.
     */
    startsFrom?: number | undefined;
    /**
     * The nearest gap after the paragraph where a batch's earlier operations
     * put one: as the batch runs that one keeps words, so a join from the
     * paragraph that reaches the gap runs into it there.
     */
    endsAt?: number | undefined;
};
/**
 * Whether a join read back from after a paragraph runs on across its mark: a
 * deleted one, or one an insertion added and another author deleted after
 * (`deletion`). A deletion its own author recorded beside the insertion (a
 * whole-paragraph deletion before a table keeps it there) ends the join read
 * back, as an added mark does.
 */
export declare const markJoinsOnFromBefore: (mark: {
    readonly info: {
        readonly author: string;
    };
    readonly deletion?: {
        readonly info: {
            readonly author: string;
        };
    } | undefined;
} | null | undefined) => boolean;
/**
 * The paragraph whose break, once gone, runs it into `position`, the start of
 * a paragraph or a place between blocks: the paragraph before it, past its text
 * boxes and the typed range boundaries between them, when its break is
 * pending removal. Into a paragraph, the two must join as
 * `joinedParagraphPosition` reads it, the rule `paragraphLeftAfter` follows
 * forward, so a join reads the same in either direction. Null when nothing runs into `position`.
 */
export declare const joinedFromBefore: (doc: PMNode, position: number) => number | null;
/**
 * Whether a pending join runs earlier words on to `paragraphPos`, the start of
 * a paragraph or a place between blocks: the paragraphs before it, back to one
 * that keeps words, all have their breaks pending removal.
 */
export declare const joinRunsWordsInto: (options: PendingJoinBoundsOptions) => boolean;
/** Empty paragraphs join too. Paragraphs taken whole leave no join to order against. */
export declare const joinRunsParagraphsInto: (options: PendingJoinBoundsOptions) => boolean;
/**
 * The first paragraph a pending join runs into the table at `tablePos`, its
 * words joining the table's first cell once accepted, or null when no join
 * runs words into it or the cell they would join is itself pending. A block
 * put before the table goes before this paragraph, as one put before any
 * paragraph of a join goes before its first (`pendingJoinParagraphs`): in
 * the gap between the join and the table it would take the joined words.
 */
export declare const firstParagraphJoiningTable: ({ doc, paragraphPos: tablePos, noteReferences, wordsWritten, }: PendingJoinBoundsOptions) => number | null;
/** The first and the last paragraph of a pending join, by node position. */
export type PendingJoinParagraphs = {
    first: number;
    last: number;
};
/**
 * The paragraphs a pending join makes one of with the paragraph at
 * `paragraphPos`, read as accepting every change leaves them: a block put
 * before it goes before `first`, and one put after it goes after `last`. A
 * join runs the words of each paragraph whose break is pending removal into
 * the paragraph it leaves, so a block put between them would take those
 * words once accepted, as the same edits applied directly never do. Where a
 * paragraph runs into one the join leaves that keeps words of its own, a
 * block after any paragraph of the join goes after the paragraph it leaves,
 * and a block before any of them goes before the first paragraph the join
 * takes in, empty ones included. Both directions cross the typed range
 * boundaries a join crosses (`joinedFromBefore`). A join into a paragraph
 * with no words left (an emptied final carrier, or one going whole) runs
 * nothing together, nor does a paragraph going whole with no join running
 * through it: blocks keep their places. As a batch runs, a paragraph an
 * earlier operation put in the join's way keeps words, so the join runs into
 * it (`endsAt`), and one put before the paragraph starts it again
 * (`startsFrom`).
 */
export declare const pendingJoinParagraphs: (options: PendingJoinBoundsOptions) => PendingJoinParagraphs;
/** Where a paragraph put after one whose break is pending removal goes. */
export type PendingBreakInsertion = 
/**
 * Right after that paragraph, with its properties: both it and the
 * paragraph its join leaves keep words once accepted, and accepting runs
 * its words into the new paragraph while the other stays its own, as a
 * paragraph typed at its end records it.
 */
{
    type: "afterParagraph";
}
/**
 * After `survivor`, the paragraph the join leaves, with that one's
 * properties, so accepting leaves one paragraph there and the new one
 * after it, as the same edits applied directly do: the paragraph keeps
 * words but the one its join leaves keeps none (a last-paragraph deletion
 * took it over), or the paragraph keeps none and reads as one paragraph
 * with the one its join leaves (`pendingJoinParagraphs`).
 */
 | {
    type: "afterJoin";
    survivor: number;
    /** Whether the paragraph itself keeps words. */
    keepsWords: boolean;
};
/**
 * The place of a paragraph put after the paragraph at `paragraphPos`
 * (`PendingBreakInsertion`). A paragraph whose break stays takes it right
 * after itself.
 */
export declare const insertionAfterPendingBreak: (options: PendingJoinBoundsOptions) => PendingBreakInsertion;
/**
 * Where a block goes before and after the paragraph at `paragraphPos`, read
 * as the joined paragraph a pending join makes of it (`pendingJoinParagraphs`):
 * before the first paragraph of the join, and after the last one with the
 * text boxes drawn in it.
 */
export declare const pendingJoinBounds: (options: PendingJoinBoundsOptions) => {
    before: number;
    after: number;
};
/** A refusal both engines give beside a pending paragraph mark deletion. */
export type PendingRefusal = Omit<FolioAIEditSkippedOperation, "id">;
/** An insertion a pending join would run into the words before it or a table after it. */
export declare const PENDING_JOIN_INSERTION_REFUSAL: PendingRefusal;
/**
 * A table placed right after a paragraph whose break is pending deletion (a
 * join, or a deletion of the paragraph after it that retires that break):
 * accepting the deletion would run the paragraph's words into the table's
 * first cell, which no direct edit does. Refused, as a join into a pending
 * inserted table is.
 */
export declare const PENDING_BREAK_TABLE_REFUSAL: PendingRefusal;
/**
 * A public operation that edits a paragraph's properties waits while the
 * paragraph's mark is pending deletion, in both engines: accepting the
 * deletion gives the joined paragraph the next paragraph's properties, so
 * the edit would not survive it. A merge carries its own result's properties
 * (`mergedParagraphProperties`). The refusal is the rule, not a gap.
 */
export declare const PENDING_PARAGRAPH_MARK_PROPERTY_REFUSAL: PendingRefusal;
/** Whether every inline the paragraph holds, anchors aside, is pending deletion. */
export declare const holdsOnlyDeletedContent: (paragraph: PMNode) => boolean;
/**
 * How accepting a join that reaches a table through a paragraph going whole
 * ends: the legacy engine keeps the incoming paragraph's break at that
 * paragraph, so its words stop before the table; the canonical engine runs
 * them on into the table's first cell.
 */
export type JoinBeforeTable = "stopsAtDeletedParagraph" | "runsIntoFirstCell";
type PendingJoinInsertionOptions = PendingJoinBoundsOptions & ({
    insertedBlock: "paragraph";
} | {
    insertedBlock: "table";
    joinBeforeTable: JoinBeforeTable;
});
/**
 * Whether the join a pending mark deletion makes stops at a table after the
 * paragraph, so a block placed there would run into it.
 */
export declare const joinStopsAtTableAfter: (options: PendingJoinInsertionOptions) => boolean;
/** A paragraph that goes whole once its pending deletions are accepted. */
export declare const PENDING_WHOLE_PARAGRAPH_REFUSAL: PendingRefusal;
/** What an operation that places no block asks of the paragraph it names. */
export type PendingMarkEdit = "paragraphProperties" | "wholeText" | "inline";
/** What an operation of this type asks of the paragraph it names. */
export declare const pendingMarkEditOf: (type: FolioDocumentOperation["type"]) => PendingMarkEdit;
export type PendingMarkEditOptions = {
    edit: PendingMarkEdit;
    doc: PMNode;
    paragraphPos: number;
    paragraph: PMNode;
    /** The paragraph's accepted reading. */
    cleanText: string;
};
/**
 * The shared property boundary, independent of the paragraph's
 * representation: any mark accepting removes, including one added and then
 * deleted by another author, takes the edited properties with it.
 */
export declare const pendingParagraphPropertiesRefusal: (mark: unknown) => PendingRefusal | undefined;
/**
 * The refusal an operation that places no block meets on a paragraph whose
 * mark is pending deletion, by the rules the default engine applies: its
 * properties wait for the change to be resolved, and so does a replacement of
 * a paragraph that goes whole; inline edits apply.
 */
export declare const pendingMarkEditRefusal: ({ edit, doc, paragraphPos, paragraph, cleanText, }: PendingMarkEditOptions) => PendingRefusal | undefined;
export {};
