import type { Node as PMNode } from "prosemirror-model";
type DeletionRange = {
    from: number;
    to: number;
};
/** Keep the text carrying one OOXML note reference together during deletion. */
export declare const expandNoteReferenceDeletionRange: (doc: PMNode, from: number, to: number) => DeletionRange | null;
/** Each whole note reference [`from`, `to`) of `doc` touches, in document order. */
export declare const noteReferenceRanges: (doc: PMNode, from: number, to: number) => DeletionRange[];
export {};
