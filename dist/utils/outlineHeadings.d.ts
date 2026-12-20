import type { Layout } from "../layout-engine/types.js";
import type { HeadingInfo } from "./headingCollector.js";
type ResolveOutlineHeadingsOptions = {
    /** Headings collected from the document `layout` was computed from. */
    collected: readonly HeadingInfo[];
    layout: Layout | null;
    previous: HeadingInfo[];
};
/**
 * The outline's headings with page numbers from `layout`.
 *
 * A heading the layout does not place keeps the page number it last had under
 * the same id, so the outline never shows a transient blank while a layout is
 * pending. An unchanged entry is returned as its previous object and an
 * unchanged list as the previous array, so consumers can skip work by identity.
 */
export declare const resolveOutlineHeadings: ({ collected, layout, previous, }: ResolveOutlineHeadingsOptions) => HeadingInfo[];
export {};
