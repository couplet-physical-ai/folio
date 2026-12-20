/**
 * Marks the native text that stands for a `w:softHyphen` or `w:noBreakHyphen`
 * run child (ECMA-376 Part 1, 17.3.3.29 and 17.3.3.18).
 *
 * The editor renders both elements as their Unicode characters so line
 * breaking and measurement treat them as text. The same characters may also be
 * authored inside `w:t`, so without this mark the save leg could not tell
 * which of the two the source held. Nothing is painted for it.
 *
 * Not inclusive, and each carrier in a paragraph has its own `id`: ProseMirror
 * keeps a non-inclusive mark only where both neighbours hold an equal mark, so
 * distinct ids mean a character typed beside or between carriers is text. The
 * ids only tell neighbours apart. They can repeat after a paste beside the
 * source or a paragraph join, which `hyphenElementRunContent` describes.
 *
 * External HTML must not be able to claim the element: `cleanPastedHtml` strips
 * the attribute unless the slice carries the internal clipboard capability, so
 * `toDOM` stamps that capability on every carrier it writes.
 */
import type { MarkExtension } from "../types.js";
type HyphenElementOptions = {
    getInternalClipboardToken?: () => string;
};
export declare const HyphenElementExtension: (options?: Partial<HyphenElementOptions> | undefined) => MarkExtension;
export {};
