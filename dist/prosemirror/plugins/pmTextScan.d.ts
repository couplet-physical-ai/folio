/**
 * Shared PM text-scanning helpers.
 *
 * ProseMirror splits text across nodes at every formatting
 * boundary (a bold-only prefix becomes its own text node), so a
 * regex run per text node misses any pattern that straddles a
 * boundary. These helpers join each block's text into one string
 * and map string offsets back to PM doc positions, so callers can
 * scan block-joined text and recover precise PM ranges.
 *
 * Used by the doc scans (anonymization terms, template directives)
 * that paint overlays on the visible paged canvas.
 */
import type { Node as PMNode } from "prosemirror-model";
export type TextChunk = {
    text: string;
    /** PM doc position where this chunk's first char lives. */
    start: number;
    /** PM position after this chunk; differs from text length for atomic fields. */
    end?: number;
};
/**
 * Collect every block-level node's text content as an array of
 * chunks (one per PM text node), grouped per uninterrupted scan segment.
 * An explicit page-break run ends a segment: it is zero-width in the joined
 * text, but a text-shaped overlay must not select across that structural atom.
 */
export declare const collectBlockChunks: (doc: PMNode) => TextChunk[][];
/**
 * One textblock's chunks, grouped per uninterrupted scan segment, for a
 * textblock that sits at `pos`.
 */
export declare const collectTextblockChunks: (node: PMNode, pos: number) => TextChunk[][];
/** Map a joined-string offset back to its PM doc position. */
export declare const offsetToDocPos: (chunks: TextChunk[], offset: number, bias?: "start" | "end") => number;
/** Join a block's chunks into the single string callers scan. */
export declare const joinChunks: (chunks: TextChunk[]) => string;
