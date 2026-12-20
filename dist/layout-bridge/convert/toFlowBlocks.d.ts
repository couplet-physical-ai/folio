/**
 * ProseMirror to FlowBlock Converter
 *
 * Converts a ProseMirror document into FlowBlock[] for the layout engine.
 * Tracks pmStart/pmEnd positions for click-to-position mapping.
 */
import type { Node as PMNode } from "prosemirror-model";
import type { FlowBlock } from "../../layout-engine/types.js";
import type { ToFlowBlocksOptions } from "./flowConversionShared.js";
export { formatCounter, resolveListTemplate, } from "../../prosemirror/listMarker.js";
export { resetBlockIdCounter } from "./flowConversionShared.js";
export type { ToFlowBlocksOptions } from "./flowConversionShared.js";
export { collectNoteRefs } from "./noteReferences.js";
export { convertBorderSpecToLayout } from "./flowBorders.js";
/**
 * Convert a ProseMirror document to FlowBlock array.
 *
 * Walks the document tree, converting each node to the appropriate block type.
 * Tracks pmStart/pmEnd positions for each block for click-to-position mapping.
 */
export declare function toFlowBlocks(doc: PMNode, options?: ToFlowBlocksOptions): FlowBlock[];
