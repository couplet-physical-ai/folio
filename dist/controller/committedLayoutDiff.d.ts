import type { Node as PMNode } from "prosemirror-model";
import type { DirtyRange } from "../paged-layout/incrementalMeasure.js";
import type { LayoutTemplatePreview } from "./layoutSession.js";
export type LayoutFlowSource = {
    doc: PMNode;
    preview: LayoutTemplatePreview;
};
export type CommittedLayoutDiff = {
    type: "full";
} | {
    type: "range";
    /** In the next document's positions. */
    range: DirtyRange;
};
/**
 * The span of `next` whose flow blocks may differ from the ones the committed
 * layout measured for `committed`, or `full` when no span bounds it.
 *
 * `full` also covers "nothing in the body flow changed": such a pass was
 * requested for an input outside it (a header, footer or note story).
 */
export declare const diffAgainstCommittedLayout: (committed: LayoutFlowSource, next: LayoutFlowSource) => CommittedLayoutDiff;
