/**
 * Tab measurement on a line: the width of content following a tab, decimal
 * tab prefixes, neighbouring tabs, and right-edge clamping.
 */
import type { FieldTextValues, Run } from "../types.js";
export declare function measureInlineWidthAfterTab(runs: Run[], tabIndex: number, fieldValues: FieldTextValues): number;
export declare function hasFollowingTabOnLine(runs: Run[], tabIndex: number): boolean;
export declare function hasPriorTabOnLine(runs: Run[], tabIndex: number): boolean;
/**
 * Whether a tab to a default stop cannot reach it on the current line: the
 * next stop on the `w:defaultTabStop` grid lies past the line's right edge.
 * Such a tab moves to the next line instead of shrinking to the margin.
 * Authored `w:tab` stops keep their own handling.
 */
export declare function defaultTabStopPastLineEnd(tab: {
    alignment: string;
    explicit?: boolean;
}, stopX: number, lineRightEdgeX: number): boolean;
/** Preserved padding can span multiple differently styled runs. */
export declare function leadingSpaceWidthAfterTab(runs: readonly Run[], tabIndex: number): number;
export declare function canClampTabToRightEdge(alignment: string, currentLineWidth: number, hasPriorTab: boolean, followingWidth: number, availableWidth: number): boolean;
/**
 * Width of the inline content preceding the first `.` in the runs that follow
 * a tab, used to anchor `decimal` tab stops. Mirrors `getTextAfterTab` +
 * decimal-prefix measurement in the painter (`renderParagraph.ts`) so the
 * measurer and painter agree on tab advance for decimal stops.
 *
 * Returns `undefined` when no decimal separator appears before the next tab
 * or line break: `calculateTabWidth` then aligns the end of that content.
 */
export declare function measureDecimalPrefixWidthAfterTab(runs: Run[], tabIndex: number, fieldValues: FieldTextValues): number | undefined;
