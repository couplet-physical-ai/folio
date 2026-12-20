import type { DocumentBody, Endnote, Footnote, HeaderFooter } from "../types/document.js";
/** The code this normalisation is reported under, owned here, not at the caller. */
export declare const UNBALANCED_MOVE_RANGE_WARNING: "unbalanced-move-range";
type NormalizeTrackedMoveRangesInput = {
    documentBody: DocumentBody;
    headers?: Map<string, HeaderFooter>;
    footers?: Map<string, HeaderFooter>;
    footnotes?: readonly Footnote[];
    endnotes?: readonly Endnote[];
};
/** The code a dropped further range is reported under. */
export declare const DROPPED_MOVE_RANGE_WARNING: "dropped-move-range";
/** A move range after the first of its kind and id, dropped. */
type DroppedMoveRange = {
    kind: "moveFrom" | "moveTo";
    id: number;
};
type NormalizeTrackedMoveRangesResult = {
    removedUnbalancedMoveRangeMarkers: number;
    /** Full ranges after a move's first, dropped: a move holds one range. */
    droppedMoveRanges?: DroppedMoveRange[];
};
export declare const normalizeTrackedMoveRanges: ({ documentBody, headers, footers, footnotes, endnotes, }: NormalizeTrackedMoveRangesInput) => NormalizeTrackedMoveRangesResult;
export {};
