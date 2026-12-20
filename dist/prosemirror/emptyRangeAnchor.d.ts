/**
 * A comment or tracked-move range that spans no content, carried across the
 * editor projection as one zero-width atom.
 *
 * A reviewer who comments at an insertion point rather than over a selection
 * gets `w:commentRangeStart` immediately followed by `w:commentRangeEnd`, and
 * then the `w:commentReference` run. The editor spells a comment as a `comment`
 * mark over the inline content its range covers, and a range over nothing has
 * no leaf to mark, so the projection dropped both markers. The comment still
 * listed — the reference survives as its own atom — but its anchor position was
 * gone, and the save wrote a reference with no range at all. A tracked move
 * whose range spans nothing loses its `w:name` the same way, and with it the
 * only thing binding the move's source to its destination.
 *
 * A pair, or an interleaved cluster of comment pairs, is one node. Two adjacent
 * boundary nodes, which is what the bookmark precedent would suggest, would
 * leave a position between them for a caret to sit in; typing there would turn
 * a point comment into a range the reviewer never drew.
 *
 * What the node holds is the model's own markers, not a copy of their fields:
 * an attribute added to `CT_MoveBookmark` is carried without being named here.
 *
 * A range that spans a bookmark boundary, a comment reference or captured
 * markup is not in this class and needs no anchor: each of those is an inline
 * node that carries a mark, so the mark path already keeps the range. Only a
 * range with nothing whatever between its two markers has no carrier.
 */
import type { ParagraphContent } from "../types/content.js";
/** A marker that opens a range the editor otherwise projects as a mark. */
type RangeStartType = Extract<ParagraphContent["type"], `${string}RangeStart`>;
/**
 * Which end closes which start.
 *
 * Both sides are derived from the model's own content union rather than
 * listed, so a `…RangeStart` added to `ParagraphContent` fails this
 * `satisfies` until somebody has said what closes it.
 */
export declare const RANGE_END_FOR_START: {
    readonly commentRangeStart: "commentRangeEnd";
    readonly moveFromRangeStart: "moveFromRangeEnd";
    readonly moveToRangeStart: "moveToRangeEnd";
};
/**
 * One typed start and the corresponding end, before source occurrences are
 * grouped into an ordered point cluster.
 *
 * Distributing over the start types pairs each start with exactly its own end,
 * so a comment start holding a move end is not a value this type has.
 */
export type RangeAnchorPair = {
    [Start in RangeStartType]: {
        start: Extract<ParagraphContent, {
            type: Start;
        }>;
        end: Extract<ParagraphContent, {
            type: (typeof RANGE_END_FOR_START)[Start];
        }>;
    };
}[RangeStartType];
export type RangeMarker = RangeAnchorPair["start" | "end"];
/** One indivisible point; markers retain their authored order. */
export type RangeAnchorAttrs = {
    markers: readonly RangeMarker[];
};
/** Whether this content is one of the six range markers, either half. */
export declare const isRangeMarker: (content: ParagraphContent) => boolean;
export type EmptyRangePlan = {
    /** The anchor to emit in place of the marker at this index. */
    anchorAt: ReadonlyMap<number, RangeAnchorAttrs>;
    /** An index whose marker an anchor at an earlier index already holds. */
    closedAt: ReadonlySet<number>;
};
/**
 * The empty ranges in one inline sequence, by the index each one's start sits
 * at.
 *
 * The window a pair may close within is a maximal run of range markers and
 * nothing else, which is what "spans no content" means once the transparent
 * wrappers are lifted. Overlapping comment pairs share an atom in source
 * order; an independent adjacent pair stays at its own start's index. A start
 * whose end is outside the run keeps the mark path, as does an unpaired end.
 */
export declare const planEmptyRanges: (content: readonly ParagraphContent[], ownership?: readonly unknown[]) => EmptyRangePlan;
export {};
