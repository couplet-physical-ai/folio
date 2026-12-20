import type { Document } from "../types/document.js";
/**
 * Comment ids whose range is not a start followed by an end in this story's
 * XML. Either half alone is invalid OOXML and anchors nothing: Word shows no
 * comment for a range that never opens.
 */
export declare const unbalancedCommentRangeIds: (xml: string) => Set<string>;
/**
 * Whether rewriting `originalXml` into `patchedXml` left a comment range with
 * only one half. A save patches the paragraphs an edit touched and keeps the
 * rest of the part byte-for-byte, so an edit that moves a range's only start
 * out of a patched paragraph and into an untouched one writes an end with no
 * start. Ranges the source already had unbalanced are not this save's doing
 * and stay tolerated.
 */
export declare const patchBreaksCommentRangeBalance: (originalXml: string, patchedXml: string) => boolean;
export declare const withoutOrphanCommentRanges: (doc: Document) => Document;
/** A save projection without exhausted definitions or any of their carriers. */
export declare const withoutExhaustedComments: (doc: Document) => Document;
