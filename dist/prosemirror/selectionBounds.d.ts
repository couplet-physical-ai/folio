import type { Selection } from "prosemirror-state";
/**
 * A selection's outer bounds. Selected cells keep the head cell as their
 * primary range, so `from` and `to` alone miss the other cells; the bounds
 * run from the first selected cell to the last, in either direction.
 */
export declare const selectionBounds: ({ ranges, }: Pick<Selection, "ranges">) => {
    from: number;
    to: number;
};
