import type { BlockContent } from "../types/document.js";
/**
 * Name the merge each tracked merge's property change belongs to.
 *
 * The default editing engine records a merge's property change, on the
 * paragraph that ends the merged group, under the id of the merge's
 * paragraph-mark deletion. A save gives every record its own `w:id`, so the
 * change also says which revision it belongs to (`resolvesWith`), and the
 * reopened document decides the two together again.
 */
export declare const linkMergePropertyChanges: (blocks: BlockContent[]) => void;
