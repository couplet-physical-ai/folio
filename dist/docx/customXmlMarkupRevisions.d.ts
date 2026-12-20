/**
 * The tracked insertion and deletion of a block custom XML element's own tags.
 *
 * A custom XML element's start and end tags are markup, not content, so no
 * `w:ins` or `w:del` can hold them: ECMA-376 Part 1 records their insertion
 * with a `w:customXmlInsRangeStart` before the element and the matching
 * `w:customXmlInsRangeEnd` after it (§17.13.5.6–7), and their deletion with
 * `w:customXmlDelRangeStart` and `w:customXmlDelRangeEnd` (§17.13.5.4–5).
 * The reader keeps a pair standing directly around an element as that
 * element's record; any other range marker stays the captured markup it was.
 */
import type { BlockContent } from "../types/document.js";
/**
 * `blocks` with each range-marker pair standing directly around a block
 * custom XML element read as that element's own record, innermost first. A
 * marker that pairs with nothing beside an element, or that carries markup
 * the record does not hold, stays as captured.
 */
export declare const withCustomXmlMarkupRevisions: (blocks: readonly BlockContent[]) => BlockContent[];
