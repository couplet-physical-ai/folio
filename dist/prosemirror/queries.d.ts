/**
 * Pure ref-API query helpers — read-only inspectors over the PM document.
 * Back the adapters' `highlightRange` / comment / tracked-change ref
 * methods.
 *
 * Every function takes the PM view (or doc) as a parameter instead of
 * closing over a framework ref, so the React and Vue adapters (and the
 * future vanilla wrapper) share one implementation.
 */
import type { Node as ProseMirrorNode } from "prosemirror-model";
import type { EditorView } from "prosemirror-view";
/** A resolved PM position range — half-open `[from, to)` in PM coordinates. */
export type PmRange = {
    from: number;
    to: number;
};
/**
 * Clamp a caller-supplied `[from, to]` range to a valid in-document span, or
 * return `null` when it cannot be made valid: non-integer, negative, reversed
 * (`to < from`), or a `from` past the document end. `to` is clamped to the
 * document size so an out-of-range end never makes `doc.resolve()` throw a
 * `RangeError`. Both adapters' `highlightRange` route raw caller positions
 * through this so the no-op contract holds identically.
 */
export declare function clampRangeToDoc(doc: ProseMirrorNode, from: number, to: number): PmRange | null;
/**
 * Resolve a `commentId` to the PM position range its `comment` mark
 * spans. Walks every inline node carrying a `comment` mark with the
 * matching id and returns the union range (earliest start → latest end),
 * so a comment whose range is interrupted by un-marked inline atoms still
 * resolves to a single span. Returns `null` when the id is no longer
 * present (the comment was deleted, or the marked text was removed) — the
 * caller distinguishes "scrolled" from "stale" on that signal.
 *
 * Pure read over `view.state`; no dispatch.
 */
export declare function findCommentRange(view: EditorView | null, commentId: number): PmRange | null;
/**
 * Resolve a tracked-change `revisionId` to the PM position range of its
 * first site. Delegates to {@link extractTrackedChanges} so a coalesced
 * revision (sites scattered across paragraphs, replace pairs, Enter
 * chains) resolves to the same entry the sidebar shows. Matches on the
 * entry's primary `revisionId`, its `insertionRevisionId`, or any
 * `coalescedRevisionIds` member. Returns `null` when no entry carries the
 * id (the change was accepted/rejected/deleted) — the caller uses this to
 * show a "location no longer exists" affordance instead of a silent
 * no-op.
 *
 * Pure read over `view.state`; no dispatch.
 */
export declare function findChangeRange(view: EditorView | null, revisionId: number): PmRange | null;
