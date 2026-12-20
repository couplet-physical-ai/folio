import type { Attrs, Mark, Node as PMNode } from "prosemirror-model";
/** A retained opaque deleted result becomes ordinary text when its last deletion resolves. */
export declare const resolvedPreservedXmlAttrs: (node: PMNode, marks: readonly Mark[]) => Attrs;
