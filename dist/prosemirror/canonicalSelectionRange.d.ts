import type { Node } from "prosemirror-model";
import { type EditorState } from "prosemirror-state";
import { CellSelection } from "prosemirror-tables";
/** Document edges denote the first and last editable content gaps. */
export declare const canonicalContentPosition: (doc: Node, position: number) => number;
/** Whole-document selection addresses paragraph content rather than document edges. */
export declare const canonicalSelectionRange: ({ doc, selection, }: Pick<EditorState, "doc" | "selection">) => {
    from: number;
    to: number;
};
/** Cell selections address each selected cell independently, in document order. */
export declare const canonicalCellSelectionRanges: (selection: CellSelection) => {
    from: number;
    to: number;
}[];
/** A selection is either one linear range or a document-ordered set of cell ranges. */
export declare const canonicalSelectionRanges: (state: EditorState) => {
    from: number;
    to: number;
}[];
