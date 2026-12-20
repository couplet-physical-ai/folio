/**
 * `nodesBetween`, `nodeAt` and the paragraph a position sits in, without
 * scanning a long fragment from its first child.
 *
 * ProseMirror finds the child holding a position by walking the parent's
 * children from index 0, so every lookup in a flat document is O(blocks).
 * Plugins that look up once per step, or once per paragraph they mapped, pay
 * O(blocks) that many times. These helpers binary-search a cached table of
 * child offsets instead and otherwise do exactly what the ProseMirror methods
 * do: the same nodes, visited in the same order, with the same arguments.
 */
import type { Node as PMNode } from "prosemirror-model";
type NodesBetweenCallback = (node: PMNode, pos: number, parent: PMNode | null, index: number) => boolean | void;
/** `doc.nodesBetween(from, to, visit)`, locating `from` by binary search. */
export declare const nodesBetweenIndexed: (doc: PMNode, from: number, to: number, visit: NodesBetweenCallback) => void;
/** `doc.nodeAt(pos)`. */
export declare const nodeAtIndexed: (doc: PMNode, pos: number) => PMNode | null;
/**
 * The innermost paragraph `doc.resolve(pos)` passes through, and the position
 * before it (`$pos.before(depth)`), or null outside every paragraph.
 */
export declare const enclosingParagraphIndexed: (doc: PMNode, pos: number) => {
    node: PMNode;
    pos: number;
} | null;
export {};
