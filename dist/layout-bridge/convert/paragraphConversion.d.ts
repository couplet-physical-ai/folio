/**
 * Converts a ProseMirror paragraph node to a ParagraphBlock, including
 * paragraph visibility and payload predicates.
 */
import type { Node as PMNode } from "prosemirror-model";
import type { ParagraphAttrs, ParagraphBlock, Run } from "../../layout-engine/types.js";
import type { ParagraphAttrs as PMParagraphAttrs } from "../../prosemirror/schema/nodes.js";
import type { CounterFreeFlowConversionOptions, FlowConversionOptions } from "./flowConversionShared.js";
import { type ParagraphListMarker } from "./paragraphAttrs.js";
import type { FlowBreakRunProjection } from "./paragraphRuns.js";
/** An explicit position also anchors drawings with no wrap mode. */
export declare const isAnchoredImageRun: (run: Run) => boolean;
export declare function hasVisibleParagraphPayload(attrs: ParagraphAttrs): boolean;
/** Whether any `w:pBdr` side draws a rule (`none`/`nil` sides draw nothing). */
export declare function drawsParagraphBorder(borders: PMParagraphAttrs["borders"]): boolean;
/** Convert a paragraph node, advancing the list counters past it. */
export declare function convertParagraph(node: PMNode, startPos: number, options: FlowConversionOptions, flowBreaks?: FlowBreakRunProjection[]): ParagraphBlock;
/** Advance the list counters past a paragraph and return the marker they give it. */
export declare function paragraphListMarker(node: PMNode, options: Pick<FlowConversionOptions, "listCounterStreams">): ParagraphListMarker;
/**
 * Convert a paragraph node given the marker the list counters give it. The
 * options carry no counter state, so the marker is the only input that
 * depends on the paragraphs before it.
 */
export declare function convertParagraphWithListMarker(node: PMNode, startPos: number, options: CounterFreeFlowConversionOptions, listMarker: ParagraphListMarker, flowBreaks?: FlowBreakRunProjection[]): ParagraphBlock;
