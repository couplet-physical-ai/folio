/**
 * The measurement key of a paragraph that an edit only moved, without
 * serializing it again.
 *
 * Every layout pass converts the document into fresh blocks, and a paragraph
 * after an edit comes out as a copy of the block kept for it with shifted
 * positions. Its key is the key of what it was moved from whenever every
 * value the key reads is the one it read then: the key never reads
 * positions, and the values a moved block shares are never written after
 * conversion. A block whose values differ, or whose origin is unknown, is
 * serialized in full.
 */
import type { ParagraphBlock } from "../types.js";
/**
 * Record that `block` is `origin`, the block kept for its paragraph, moved:
 * the two show the same, positions aside.
 */
export declare const noteParagraphOrigin: (block: ParagraphBlock, origin: ParagraphBlock) => void;
/** `block`'s key: a recorded one while its values hold, else `compute`'s. */
export declare const memoizedParagraphKey: (block: ParagraphBlock, generation: number, compute: (block: ParagraphBlock) => string) => string;
