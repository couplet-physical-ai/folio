/** Zero-width comment or tracked-move range that spans no content. */
import type { NodeExtension } from "../types.js";
type RangeAnchorOptions = {
    getInternalClipboardToken?: () => string;
};
/** The node name, for callers asking whether a paragraph holds any content. */
export declare const RANGE_ANCHOR_NODE_NAME = "rangeAnchor";
/** The attribute the DOM spelling carries both markers in. */
export declare const RANGE_ANCHOR_DOM_ATTRIBUTE = "data-docx-range-anchor";
export declare const RangeAnchorExtension: (options?: Partial<RangeAnchorOptions> | undefined) => NodeExtension;
export {};
