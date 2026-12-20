/**
 * Converts a paragraph's inline content (text, tabs, breaks, fields, symbols,
 * images, note references) to layout runs, projecting page breaks and
 * inline marks.
 */
import type { Node as PMNode } from "prosemirror-model";
import type { Run, RunFormatting } from "../../layout-engine/types.js";
import type { CounterFreeFlowConversionOptions } from "./flowConversionShared.js";
/** A `w:br w:type="page"` the projection lifts out of the paragraph's runs. */
export type PageBreakRunProjection = {
    kind: "page";
    pmStart: number;
    pmEnd: number;
    trackedChange?: Pick<RunFormatting, "isInsertion" | "changeAuthor" | "changeDate" | "changeRevisionId" | "isSuggestion" | "suggestionId">;
};
/**
 * A `w:br w:type="column"` (§17.18.3) the projection lifts out of the
 * paragraph's runs: the text after it restarts in the next column.
 */
export type ColumnBreakRunProjection = {
    kind: "column";
    pmStart: number;
    pmEnd: number;
};
/** A break that ends the paragraph's flow where it stands. */
export type FlowBreakRunProjection = PageBreakRunProjection | ColumnBreakRunProjection;
/**
 * Convert a paragraph node to runs. With `flowBreaks`, page and column breaks
 * are lifted out of the runs into that list for the caller to split at.
 */
export declare function paragraphToRuns(node: PMNode, startPos: number, _options: CounterFreeFlowConversionOptions, flowBreaks?: FlowBreakRunProjection[]): Run[];
