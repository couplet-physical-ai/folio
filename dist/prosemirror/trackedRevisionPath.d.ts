import type { Mark, Node as PMNode } from "prosemirror-model";
import type { InlineWrapperLayer, TrackedRevisionAncestor } from "./schema/marks.js";
/** The wrappers `node` sits inside, outermost first; empty when it sits in none. */
export declare const inlineWrapperStackOf: (node: PMNode) => readonly InlineWrapperLayer[];
/** One layer of the path used to write and enumerate a tracked run. */
export declare const trackedRevisionLayerOf: (mark: Mark, node: PMNode) => TrackedRevisionAncestor;
type EnclosingInsertionAncestorsOptions = {
    /** The insertion a deletion mark shares its text with, if any. */
    insertionMark: Mark | undefined;
    ancestors: readonly TrackedRevisionAncestor[];
    node: PMNode;
};
/** The deletion's ancestor path, with the insertion it sits in as the outermost layer. */
export declare const enclosingInsertionAncestors: ({ insertionMark, ancestors, node, }: EnclosingInsertionAncestorsOptions) => readonly TrackedRevisionAncestor[];
/** The authored revision layers already owned by a mark, outermost first. */
export declare const trackedRevisionPathOf: (mark: Mark) => readonly TrackedRevisionAncestor[];
/** Promote a surviving existing layer; callers cannot supply a fresh identity. */
export declare const retainedTrackedRevisionMark: (mark: Mark, keepLayer: (layer: TrackedRevisionAncestor) => boolean) => Mark | null;
export {};
