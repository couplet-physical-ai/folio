/**
 * Handing one paragraph's properties to another, as a removed paragraph mark
 * requires.
 *
 * A paragraph's properties live on its mark, and a removed mark leaves the
 * paragraph after it: that is the paragraph left once the change is accepted.
 * An edit that should read as the FIRST paragraph (a merge, a Backspace at a
 * paragraph's start, a deletion across paragraphs) therefore gives the second
 * the first's properties, recorded as a property change under the same
 * revision, so accepting reads as the direct edit and rejecting restores the
 * second's own.
 */
import type { Node as PMNode } from "prosemirror-model";
import type { Transaction } from "prosemirror-state";
import type { NumberingMap } from "../docx/numberingParser.js";
import { type RunStyleResolver } from "./runStyleFormatting.js";
import type { ParagraphPropertyChangeAttrs } from "./schema/nodes.js";
type RecordedFormatting = NonNullable<ParagraphPropertyChangeAttrs["previousFormatting"]>;
export declare const paragraphPropertySnapshotsDiffer: (left: RecordedFormatting, right: RecordedFormatting) => boolean;
type CarryParagraphPropertiesOptions = {
    tr: Transaction;
    /** The paragraph that takes the properties. */
    position: number;
    /** The paragraph whose properties it takes. */
    source: PMNode;
    styleResolver: RunStyleResolver | null;
    numbering: NumberingMap | null;
    /** Records the change as a tracked property change; applied directly when omitted. */
    revision?: ParagraphPropertyChangeAttrs["info"];
};
/**
 * Give a paragraph another one's properties: the pPr a property change
 * covers. Its identity, mark, mark run properties and section stay its own,
 * and its runs are re-read in the new style. `tracked` says whether a property
 * change now records what it had: a paragraph holds one, and a pending one
 * already records it.
 */
export declare const carryParagraphProperties: ({ tr, position, source, styleResolver, numbering, revision, }: CarryParagraphPropertiesOptions) => {
    tr: Transaction;
    changed: boolean;
    tracked: boolean;
};
type ParagraphLeftAfterOptions = {
    doc: PMNode;
    paragraphPos: number;
    /** Breaks a batch's deferred final-paragraph deletion will remove. */
    removedBreakPositions?: ReadonlySet<number>;
};
/**
 * The paragraph left once the break of the paragraph at `paragraphPos` goes:
 * the next one, or, when its own break is pending deletion too, the first
 * paragraph after it whose break stays. Null when no paragraph follows.
 */
export declare const paragraphLeftAfter: ({ doc, paragraphPos, removedBreakPositions, }: ParagraphLeftAfterOptions) => number | null;
/**
 * A paragraph now holds the break another one had (a split, or a paste into
 * it, leaves that break on the last part) but reads with other properties:
 * record the other's as its property change. Rejecting the inserted breaks
 * leaves this paragraph, which then reads as the one that was there. A
 * pending property change on the other one travels as it is. Returns whether
 * a change under `revision` was written.
 */
export declare const recordReplacedParagraphProperties: ({ tr, position, replaced, revision, }: {
    tr: Transaction;
    position: number;
    replaced: PMNode;
    revision: ParagraphPropertyChangeAttrs["info"];
}) => boolean;
export {};
