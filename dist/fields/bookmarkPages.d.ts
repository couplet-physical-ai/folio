import type { FlowBlock, Page } from "../layout-engine/types.js";
/**
 * Map each bookmark name to the 1-indexed page its anchoring paragraph lands on,
 * for PAGEREF resolution. Computed as a post-pass over a finished layout: walk
 * pages -> fragments -> the source block's bookmarks. A bookmark whose paragraph
 * splits across pages takes the first (lowest) page it appears on, matching how
 * Word resolves a PAGEREF to the start of the bookmark.
 */
export declare function buildBookmarkPageMap(pages: readonly Page[], blocks: readonly FlowBlock[]): Map<string, number>;
