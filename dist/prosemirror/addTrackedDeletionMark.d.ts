import type { Mark } from "prosemirror-model";
import type { Transform } from "prosemirror-transform";
type AddTrackedDeletionMarkOptions = {
    tr: Transform;
    from: number;
    to: number;
    mark: Mark;
    insertionPolicy: "preserve-pending" | "retract-own";
};
/**
 * Already deleted runs keep their revision identity and enclosing insertion path.
 * An own insertion containing deleted descendants is marked rather than retracted:
 * removing its carrier would also remove another pending revision.
 */
export declare const addTrackedDeletionMark: ({ tr, from, to, mark, insertionPolicy, }: AddTrackedDeletionMarkOptions) => void;
export {};
