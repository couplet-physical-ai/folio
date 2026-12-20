/**
 * One traversal over the comment markers a story's blocks hold.
 *
 * Both sides of the editor round trip need it: the conversion has to know
 * which comments own a range before it decides a reference is a point comment,
 * and the save path has to know which comments still lack a reference. Two
 * walks would drift.
 */
import { type PreservedCommentRangeMarker } from "@stll/docx-core/ops";
import type { BlockContent, Paragraph, ParagraphContent } from "../types/document.js";
type CommentMarker = Extract<ParagraphContent, {
    type: "commentRangeStart";
} | {
    type: "commentRangeEnd";
} | {
    type: "commentReference";
}>;
/** A marker inside a paragraph, in the inline-content array it sits in. */
export type InlineCommentMarkerSlot = {
    level: "inline";
    /** The inline-content array the marker sits in, so a caller can splice it. */
    content: ParagraphContent[];
    index: number;
    item: CommentMarker;
};
/** A range marker between blocks, in the block array it sits in. */
export type BlockCommentMarkerSlot = {
    level: "block";
    content: BlockContent[];
    index: number;
    item: Extract<BlockContent, {
        type: "commentRangeStart";
    } | {
        type: "commentRangeEnd";
    }>;
};
/**
 * A range marker a table keeps between its rows, or a row between its cells,
 * as positioned markup. It is written back where it stood, so a caller reads
 * it as one of the range's markers but has nothing to splice.
 */
export type PositionedCommentMarkerSlot = {
    level: "positioned";
    item: PreservedCommentRangeMarker;
};
export type CommentMarkerSlot = InlineCommentMarkerSlot | BlockCommentMarkerSlot | PositionedCommentMarkerSlot;
export declare const visitCommentMarkers: (blocks: readonly BlockContent[], visit: (slot: CommentMarkerSlot) => void) => void;
/** A paragraph's comment markers, in document order. */
export type ParagraphCommentMarkers = (paragraph: Paragraph) => readonly CommentMarker[];
/** A paragraph's comment markers, read from all of its content. */
export declare const paragraphCommentMarkers: ParagraphCommentMarkers;
/**
 * Each paragraph's comment markers, read once per paragraph object. Only for
 * documents whose paragraphs are never changed in place, as a session's
 * versions are: an edit replaces the paragraphs it changes.
 */
export declare class CommentMarkerCache {
    private readonly known;
    readonly read: ParagraphCommentMarkers;
}
type CommentMarkerWalk = {
    markersOf: ParagraphCommentMarkers;
    visit: (item: CommentMarker, position: "content" | "positioned") => void;
    enterParagraph?: (paragraph: Paragraph) => void;
};
/** Every source comment marker in story order, with paragraph reads cached by the caller. */
export declare const visitCommentMarkerItems: (blocks: readonly BlockContent[], { markersOf, visit, enterParagraph }: CommentMarkerWalk) => void;
/** Gaps at which positioned table or row markers enter canonical paragraph traversal. */
export declare const positionedCommentGaps: (blocks: readonly BlockContent[], skippedContinuations: ReadonlySet<Paragraph>) => {
    before: Map<Paragraph, CommentMarker[]>;
    after: Map<Paragraph, CommentMarker[]>;
};
/** `removeCommentMarkers`, in the text boxes the blocks draw as well. */
export declare const removeCommentMarkersThroughTextBoxes: (blocks: readonly BlockContent[], commentIds: ReadonlySet<number>) => BlockContent[];
/** Remove every serialized anchor record for comments whose definitions are retired. */
export declare const removeCommentMarkers: (blocks: readonly BlockContent[], commentIds: ReadonlySet<number>) => BlockContent[];
/**
 * Comments that open a range anywhere in these blocks.
 *
 * A `commentReference` whose id is absent has no highlight of its own — the
 * point-comment shape the model's `CommentReference` documents — and only that
 * one needs its mark anchored onto neighbouring text. Anchoring one whose range
 * exists stretches that range to wherever the reference sits, which is how a
 * comment on one word came back covering the rest of the sentence. The range
 * and the reference need not share a paragraph, so the question is asked of the
 * whole story: a reference that trails the end of a range three paragraphs back
 * is still not a point comment.
 */
export declare const rangedCommentIds: (blocks: readonly BlockContent[]) => ReadonlySet<number>;
export {};
