import type { HeadingInfo } from "./headingCollector.js";
/** Maximum heading depth displayed in the document outline. */
export type OutlineDepth = 2 | 3 | "all";
export declare const DEFAULT_OUTLINE_DEPTH = 2;
/** Filter headings for the outline without changing their document order. */
export declare const filterHeadingsByDepth: (headings: readonly HeadingInfo[], depth: OutlineDepth) => HeadingInfo[];
