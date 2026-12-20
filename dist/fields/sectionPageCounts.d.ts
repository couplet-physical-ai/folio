import type { Page } from "../layout-engine/types.js";
/**
 * Count how many pages belong to each section (by `Page.sectionIndex`, defaulting
 * to 0 for single-section documents), for resolving SECTIONPAGES. A field on a
 * page reads the count for that page's section.
 */
export declare function buildSectionPageCounts(pages: readonly Page[]): Map<number, number>;
