/**
 * Every comment a story anchors keeps exactly one `w:commentReference`.
 *
 * The reference is the run Word paints the visible comment mark with, and its
 * position among the range ends around it is what a reader sees as the marks'
 * order. That position is authored data, so the editor carries it as a node
 * and `fromProseDoc` writes it back where it sat. The serializer therefore
 * writes what the model says and never invents a reference of its own: a
 * per-paragraph guess put one after every range end, which regrouped the marks
 * at a shared boundary and painted a comment spanning three paragraphs three
 * times.
 *
 * A model can still arrive with a range and no reference at all — a package
 * written by a library that omitted it — and Word shows no mark for such a
 * comment. This closes that gap once, for the whole story, by placing the
 * missing reference after the comment's last range end.
 *
 * The parser calls it once at open, over every story, so both engines read
 * the same repaired model. The ProseMirror conversion calls it too, for a
 * model built without the parser: `fromProseDoc` for the body,
 * `proseDocToBlocks` for a header, footer or note. Markdown has no comment
 * syntax to import one through. The save path does not complete a reference
 * of its own, and keeps the paragraphs an edit did not touch byte-for-byte:
 * like a minted paragraph id, the repaired reference reaches the package only
 * in a paragraph the save rewrites anyway.
 */
import type { BlockContent } from "../types/document.js";
/**
 * Give every comment that a `commentRangeEnd` closes but no `commentReference`
 * names, in any of `stories`, a reference after its last end. Answers how
 * many were added.
 */
export declare const completeCommentReferences: (...stories: readonly (readonly BlockContent[])[]) => number;
