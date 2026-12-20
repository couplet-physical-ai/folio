/**
 * What survives when an edit replaces a span of inline content.
 *
 * ProseMirror gives a replacement the marks it inherits at the boundary, and
 * drops any mark declared `inclusive: false` once the span reaches the end of
 * what that mark covers. For formatting that is right. For a mark that names
 * something outside itself — the comment this text is commented by, the
 * address this text links to — it is not: the target survives the edit, and
 * only the mark saying so is lost. A comment loses the range start that lived
 * on the replaced text, so the save emits a `commentRangeEnd` with no
 * `commentRangeStart`, invalid OOXML and a comment anchored to nothing; a
 * hyperlink simply stops being a link. Zero-width anchors fare worse still: a
 * plain replace deletes them outright.
 *
 * The alignment helper preserves a comment's coverage. Unchanged text
 * keeps its ranges; inserted text takes the comments of the replaced aligned
 * span. It can propose a point at the replacement start for an emptied range;
 * downstream ranged-comment exhaustion may retire that comment. The applier
 * decides alignment once for direct and tracked edits.
 * Canonical replacements place comment anchors by the docx-core policy
 * beside `rangeEndAfterDeletion`: markers inside the replaced words stay,
 * in order, before the new words, and a range left covering nothing goes.
 *
 * - `comment` mark: carried over its aligned replacement span.
 * - `hyperlink` mark: the replacement carries the first link the span held, so
 *   replacing a link's display text leaves the link on the new text. A span
 *   crossing two links keeps the one it opens in, because the mark excludes
 *   itself and a replacement is one run of text with one address.
 * - `footnoteRef` mark (footnotes and endnotes alike): not carried. It marks
 *   the reference's own number, not prose around it, and it serializes as a
 *   bare `w:footnoteReference` run, so carrying it onto a replacement would
 *   discard the new text. Replacing a reference's text deletes the reference,
 *   as deleting that text does.
 * - `runIdentity` mark: not carried. It is one authored run's identity and the
 *   markup that run carried, not a target. A replacement is characters the
 *   session named by its `w:rsidR` did not write, so carrying it would fuse
 *   the replacement into a run it was never part of and stamp it with an
 *   editing session it did not belong to.
 * - tracked-change marks (`insertion`, `deletion`, `runPropertyChange`): not
 *   carried. The applier decides them per edit mode and writes them itself.
 * - `inlineWrapper` mark: not carried. Every wrapper kind states something
 *   about the text under it and names nothing outside itself, so boundary
 *   inheritance is the right rule: a replacement inside a bidirectional
 *   override is still inside it, and one that replaces the whole of it is not.
 * - `commentReference` node: kept after the replacement, where the comment's
 *   last covered position now is.
 * - `rangeAnchor` node: kept after the replacement. A comment or move range
 *   that spans no content has no mark to carry, so replacing the words around
 *   a point comment would otherwise delete the comment outright.
 * - `moveRangeBoundary` node: a start kept before the replacement, an end
 *   after it, so replacing a moved span keeps that range's identity and scope.
 * - `bookmarkBoundary` node: a start kept before the replacement, an end after
 *   it, so the bookmark still covers the new text.
 * - `textBoxAnchor` node: kept after the replacement; the shape it anchors
 *   outlives the sentence it was typed into.
 * - `renderedPageBreak` node: dropped with the text. It is Word's cached
 *   pagination, re-derived on layout, and nothing else names it.
 * - every other mark: formatting, and left to boundary inheritance, which
 *   already gives the replacement the formatting of the text it replaces.
 *
 * Removing the owning block removes its comment. Point anchors proposed by
 * the alignment helper do not override ranged-comment retirement.
 */
import { Fragment, Mark, type Node as PMNode, type Schema } from "prosemirror-model";
import type { Transaction } from "prosemirror-state";
/**
 * What a replacement does with each mark the schema declares
 * `inclusive: false`. Boundary inheritance already handles every other mark,
 * so this table is exactly the set that needs a decision; a new
 * non-inclusive mark that is missing from it fails
 * `replacedAnnotations.test.ts` rather than silently following the text.
 */
export declare const NON_INCLUSIVE_MARK_DISPOSITION: {
    readonly comment: "carry";
    readonly hyperlink: "carry";
    readonly footnoteRef: "followsTheText";
    readonly runIdentity: "followsTheText";
    readonly hyphenElement: "followsTheText";
    readonly insertion: "followsTheText";
    readonly deletion: "followsTheText";
    readonly runPropertyChange: "followsTheText";
    readonly inlineWrapper: "followsTheText";
};
/** The mark names in the schema that a replacement must not silently drop. */
export declare const nonInclusiveMarkNames: (schema: Schema) => string[];
/** One typed anchor for a comment authored as a point. */
export declare const commentPoint: (schema: Schema, id: number) => PMNode;
type ResolvedCommentPointCollectorOptions = {
    removes: (node: PMNode, position: number) => boolean;
    retiresStructure: (node: PMNode, position: number) => boolean;
};
/** The same collector serves standalone commands and the existing bulk walk. */
export declare const createResolvedCommentPointCollector: ({ removes, retiresStructure, }: ResolvedCommentPointCollectorOptions) => {
    visit: (node: PMNode, position: number, previous?: PMNode) => boolean;
    finish: () => Map<number, number>;
};
export type ReplacedAnnotations = {
    /** Marks the replacement must carry, in document order. */
    carried: readonly Mark[];
    /** Anchors restored before the replacement, in their original order. */
    leading: readonly PMNode[];
    /** Anchors restored after the replacement, in their original order. */
    trailing: readonly PMNode[];
};
export declare const hasReplacedAnnotations: ({ carried, leading, trailing, }: ReplacedAnnotations) => boolean;
/**
 * The annotations carried by `[from, to)`. An anchor counts only when the
 * range covers it whole: a partially covered atom is not deleted by the
 * replacement either.
 */
export declare const surveyReplacedAnnotations: (doc: PMNode, from: number, to: number) => ReplacedAnnotations;
/**
 * {@link surveyReplacedAnnotations} over the span as it reads once accepted:
 * what a replacement of it carries, which a direct edit of the same text
 * carries too.
 */
export declare const surveyAcceptedReplacedAnnotations: (doc: PMNode, from: number, to: number) => ReplacedAnnotations;
type AnnotatedReplacementOptions = {
    annotations: ReplacedAnnotations;
    /** The replacement's own inline content, already carrying its formatting. */
    content: Fragment;
};
type AnnotatedReplacement = {
    fragment: Fragment;
    /** Size of the anchors restored before the replacement's own content. */
    leadingSize: number;
    /** Size of the replacement's own content, once the marks are on it. */
    contentSize: number;
};
/** `marks` with the carried marks added, each type's exclusions respected. */
export declare const addCarriedMarks: (marks: readonly Mark[], carried: readonly Mark[]) => readonly Mark[];
/**
 * The comments covering the content on both sides of `[from, to)`, across a
 * paragraph's edge too: text an edit puts there lies between the two points
 * a save writes for each, so the saved package reopens with it covered.
 */
export declare const commentsSpanningInsertion: (doc: PMNode, from: number, to?: number) => Mark[];
/**
 * The mark sets of a run of text a TRACKED edit inserts at `at` (one set per
 * piece, in order), with the comments that keep every comment one stretch.
 *
 * A tracked replacement keeps the replaced text (as a deletion), and that text
 * keeps its comments, so a comment carried or inherited onto the insertion
 * only CONTINUES its range: it stays when, through the run, it reaches the
 * content directly before or after `at`, and goes otherwise. Between two
 * pieces that have a comment (the neighbours included), every piece takes
 * it, or the run would split it in two.
 */
export declare const commentsForTrackedInsertion: (doc: PMNode, at: number, pieces: readonly (readonly Mark[])[]) => (readonly Mark[])[];
/**
 * Where, within the text a tracked replacement removes (`from` to `to`), each
 * piece of its new text goes, one position per piece and never decreasing.
 *
 * The redline reads the removed text first and the new text after it, so by
 * default every piece goes at `to`. A piece given a comment goes where that
 * comment's stretch of removed text ends instead, next to it; the pieces
 * before it that have no comment go where that stretch begins, and the ones
 * after it follow it. So each comment stays one stretch, holding the removed
 * text it held and exactly the new text given it.
 */
export declare const placeTrackedInsertion: (doc: PMNode, from: number, to: number, pieces: readonly (readonly Mark[])[]) => number[];
/**
 * `tr` with every comment in the paragraph at `at` covering one stretch.
 *
 * A comment is saved as two points, `w:commentRangeStart` and
 * `w:commentRangeEnd`, so it covers everything between its first and last
 * covered character. A tracked replacement over separate comments gives its
 * new text all of them, as the direct edit does, but the new text sits next
 * to only one of their removed stretches: the others then skip the removed
 * text between. The saved package cannot hold that gap and covers it, so the
 * live document covers it too. Otherwise rejecting the replacement before and
 * after a save gives different comment ranges.
 */
export declare const joinCommentStretches: (tr: Transaction, at: number) => Transaction;
/**
 * The comments content inserted at the block boundary `at` must carry: those
 * covering the content on both sides of it. A comment range is two points in
 * document order, so what lands between them is covered whether the range
 * crosses paragraphs, empty paragraphs or a table edge, and the saved package
 * reopens exactly so. A merge's separator lands on such a boundary too.
 */
export declare const commentsAcrossBlockBoundary: (doc: PMNode, at: number) => Mark[];
/** `content` with the surveyed marks on it and the surveyed anchors around it. */
export declare const annotatedReplacement: ({ annotations: { carried, leading, trailing }, content, }: AnnotatedReplacementOptions) => AnnotatedReplacement;
/**
 * The marks a replacement inherits at `[from, to)`, exactly as
 * `Transaction.insertText` would compute them.
 */
export declare const inheritedReplacementMarks: (doc: PMNode, from: number, to: number) => readonly Mark[];
export {};
