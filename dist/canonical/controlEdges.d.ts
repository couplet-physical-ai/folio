import type { Node as ProseMirrorNode } from "prosemirror-model";
/** Which ends of an edit stand just inside a content control's edge. */
export type ControlEdges = {
    start?: true;
    end?: true;
};
/**
 * Just inside a content control's edge, the editor position, not the source
 * gap, says the text belongs to the control: a replacement of exactly its
 * text goes in it, and the control stays.
 */
export declare const controlEdgesAt: (doc: ProseMirrorNode, from: number, to: number) => ControlEdges;
