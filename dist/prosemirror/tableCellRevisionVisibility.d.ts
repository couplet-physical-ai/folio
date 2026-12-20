import type { TableCellAttrs } from "./schema/nodes.js";
/** Whether a tracked cell remains in the requested reviewed view. */
export declare const isTableCellRetainedInReviewView: (kind: NonNullable<TableCellAttrs["cellMarker"]>["kind"] | undefined, view: "original" | "final") => boolean;
