import type { Mark, Node as PMNode } from "prosemirror-model";
type CollectMarksInRangeOptions = {
    doc: PMNode;
    from: number;
    to: number;
};
/** Collect one representative per mark type, preferring visible underline state. */
export declare const collectMarksInRange: ({ doc, from, to, }: CollectMarksInRangeOptions) => Mark[];
export {};
