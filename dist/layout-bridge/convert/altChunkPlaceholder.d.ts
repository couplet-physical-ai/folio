/**
 * What a page shows for a `w:altChunk`, whose content Folio cannot import.
 *
 * The node stays a preserved leaf, so saving replays it untouched. These blocks
 * exist only in layout: every position in them is the boundary after the node,
 * so a click lands outside the chunk, in the nearest text.
 */
import type { Node as PMNode } from "prosemirror-model";
import type { ParagraphBlock } from "../../layout-engine/types.js";
import { type FlowConversionOptions } from "./flowConversionShared.js";
/** The marker where no editor supplies a localised one. */
export declare const ALT_CHUNK_DEFAULT_MARKER_TEXT = "Content not displayed";
/**
 * The placeholder for a preserved block at `pos`, or nothing when the block is
 * not an altChunk. Only the first paragraph addresses the node.
 */
export declare const convertAltChunkPlaceholder: (node: PMNode, pos: number, options: FlowConversionOptions) => ParagraphBlock[];
