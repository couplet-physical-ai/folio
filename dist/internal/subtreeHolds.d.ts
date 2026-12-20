import type { Node as PMNode } from "prosemirror-model";
/**
 * Whether a node, or any node under it, is one `carries` names, decided once
 * per node.
 *
 * ProseMirror nodes are immutable and an edit shares every subtree it does
 * not touch, so a walk that only needs the nodes `carries` names can skip
 * every child this answers `false` for: an edit then costs the path it
 * changed, not every node of the document. Leaves are answered directly
 * rather than kept.
 */
export declare const subtreeHolds: (carries: (node: PMNode) => boolean) => ((node: PMNode) => boolean);
