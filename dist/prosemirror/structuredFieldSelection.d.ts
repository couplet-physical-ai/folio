/**
 * A field with its result in runs is one thing to an edit: its result is
 * rebuilt from the field, and cannot hold a revision. Edits start from the
 * selection or from a range the browser names, so neither ends inside one.
 */
import type { Node as PMNode } from "prosemirror-model";
import { type EditorState, type Selection } from "prosemirror-state";
export declare const STRUCTURED_FIELD_NODE_NAME = "structuredField";
export declare const isInsideField: (doc: PMNode, position: number) => boolean;
/** A range with the whole of each field an end of it stands in; a caret beside the field. */
export declare const rangeOutsideFields: (doc: PMNode, { from, to }: {
    from: number;
    to: number;
}) => {
    from: number;
    to: number;
};
/**
 * The selection of `state` with no end inside a structured field, or
 * `undefined` when it already stands outside every one: a caret goes to the
 * nearer edge, a range takes in the whole field, and a selected node inside
 * gives way to the field.
 */
export declare const selectionOutsideFields: ({ doc, selection }: EditorState, previous: EditorState) => Selection | undefined;
