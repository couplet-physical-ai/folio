import type { Node as PMNode } from "prosemirror-model";
/**
 * Whether an inline atom extends a comment range it sits in.
 *
 * - `extends`: a comment mark on the atom keeps the comment's range alive.
 * - `inert`: the atom is invisible to the reader, so a comment mark on it would
 *   be a ghost range nobody can see or select. Comment integrity never counts
 *   the atom as range content. On references, an authored mark can still
 *   record which other ranges remain open at that position.
 *
 * This is separate from revision ownership: a cached rendered page break must
 * stay inside its tracked-change wrapper, but it can never hold a comment on
 * its own.
 */
export type CommentRangeInlineAtomParticipation = "extends" | "inert";
/** Keyed by the tracked-run atom set, which the fixed-point test binds to the schema. */
export declare const COMMENT_RANGE_INLINE_ATOM_PARTICIPATION: Readonly<{
    readonly bookmarkBoundary: "extends";
    readonly commentReference: "inert";
    readonly commentRangeBoundary: "inert";
    readonly field: "extends";
    readonly hardBreak: "extends";
    readonly image: "extends";
    readonly math: "extends";
    readonly moveRangeBoundary: "extends";
    readonly noteMarker: "extends";
    readonly pageBreakRun: "extends";
    readonly preservedXml: "extends";
    readonly rangeAnchor: "inert";
    readonly renderedPageBreak: "inert";
    readonly shape: "extends";
    readonly structuredField: "extends";
    readonly symbol: "extends";
    readonly tab: "extends";
    readonly text: "extends";
    readonly textBoxAnchor: "extends";
}>;
/** Whether an inline atom cannot extend a comment's coverage. */
export declare const isCommentRangeInertAtom: (node: PMNode) => boolean;
