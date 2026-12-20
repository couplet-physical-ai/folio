/**
 * Post-conversion passes over the flow block list: terminal empty-paragraph
 * suppression, leading empty outline reservation, and run-in paragraph
 * merging.
 */
import type { FlowBlock, ParagraphAttrs, ParagraphBlock } from "../../layout-engine/types.js";
/** Copy layout attributes without mutating a cached block or losing its frame. */
export declare function withParagraphAttrs(block: ParagraphBlock, attrs: ParagraphAttrs): ParagraphBlock;
export declare function suppressFinalEmptyParagraphAfterTable(blocks: FlowBlock[]): void;
export declare function suppressFinalParagraphInRepeatedEmptySuffix(blocks: FlowBlock[]): void;
/**
 * A bookmark can keep the editable paragraph around an inline box. The box
 * occupies the paragraph's line. Keep the anchor and its before spacing,
 * placing the trailing spacing after the box. Leave mixed anchors alone.
 */
export declare function suppressEmptyInlineTextBoxHosts(blocks: FlowBlock[]): void;
export declare function reserveLeadingEmptyOutlineHeight(blocks: FlowBlock[]): void;
export declare function mergeRunInParagraphs(blocks: FlowBlock[]): FlowBlock[];
