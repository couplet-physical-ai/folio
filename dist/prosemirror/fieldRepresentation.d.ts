import { type Node as PMNode } from "prosemirror-model";
import type { FieldAttrs } from "./schema/nodes.js";
export declare const fieldCommentCoverage: (fieldKind: FieldAttrs["fieldKind"]) => "children" | "field";
/** Current children alone decide whether a field needs editable structural content. */
export declare const fieldRequiresStructuredContent: (children: readonly PMNode[]) => boolean;
/** Resolution collapses a field only when the atom can retain its result. */
export declare const canonicalFieldNode: (node: PMNode) => PMNode;
