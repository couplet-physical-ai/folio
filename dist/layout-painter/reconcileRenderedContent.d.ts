/**
 * Bring a painted page's content up to a fresh rendering of it while keeping
 * the painted nodes that did not change. Replacing the whole content area for
 * one edited paragraph makes the browser restyle, lay out, paint and raster
 * every line on the page; keeping the unchanged nodes limits that to the
 * paragraphs the edit touched.
 */
/**
 * Make `painted` equal to `fresh` (as `isEqualNode` compares them), keeping
 * every node of `painted` that shows what its counterpart in `fresh` shows and
 * moving in from `fresh` only the smallest subtrees that differ: an edit in
 * one table cell replaces that cell's changed line, not the table. Returns
 * false, changing nothing, when the two differ in their own attributes or in
 * their number of children: the caller then replaces `painted` whole.
 *
 * The fresh nodes it moves leave `fresh`; what remains there is the caller's
 * to release.
 */
export declare const reconcileRenderedContent: (painted: Element, fresh: Element) => boolean;
