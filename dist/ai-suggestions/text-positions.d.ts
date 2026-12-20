/**
 * Positional text helpers.
 *
 * ProseMirror positions are not the same as string offsets — each block
 * node adds two positions (its open + close tokens) that are absent
 * from a flattened text representation. The helpers in this module
 * walk a PM document, returning the plain text alongside an index
 * lookup that maps each text character back to its PM position.
 *
 * Used by the AI suggestion conflict resolver (to anchor suggestions
 * back into the live document) and by the mock generator (to map
 * regex hits back to PM ranges).
 */
import type { Node as PMNode } from "prosemirror-model";
export type PositionalText = {
    /** Concatenated text content, with `\n` between block nodes. */
    text: string;
    /**
     * For each character at index `i` in `text`, returns the PM position
     * of that character (i.e., the position just before it). Block
     * separator characters map to the position immediately after the
     * preceding block.
     */
    pmPositionAt: (textIndex: number) => number;
    /**
     * Resolve a text span without absorbing an explicit zero-width structure.
     * Returns `null` when the span crosses one.
     */
    pmRangeAt: (startTextIndex: number, endTextIndex: number) => {
        from: number;
        to: number;
    } | null;
};
/**
 * Walk a slice of the document, returning its text plus a position
 * lookup. The walk skips past block boundaries, inserting a
 * separator character so consumers can identify line breaks.
 */
export declare function buildPositionalText(doc: PMNode, from?: number, to?: number): PositionalText;
