/**
 * A display list narrowed to some of its pages.
 *
 * Page indices appear in three places besides `pages`: internal link targets,
 * outline entries, and `unsupported` reports. Each is re-indexed onto the kept
 * pages; a link or outline entry that points at a dropped page is removed, so
 * a backend never meets an index into a page it was not given.
 */
import type { DisplayList } from "./types.js";
/** Keep `pageIndices` (0-based, in the order given; duplicates are dropped). */
export declare const selectDisplayPages: (list: DisplayList, pageIndices: readonly number[]) => DisplayList;
