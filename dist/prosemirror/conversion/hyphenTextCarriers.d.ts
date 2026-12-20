import type { NoBreakHyphenContent, SoftHyphenContent, TextContent } from "../../types/document.js";
/** These source units render as native text while keeping one logical atom each. */
export declare const HYPHEN_TEXT_CARRIERS: {
    readonly softHyphen: "­";
    readonly noBreakHyphen: "‑";
};
/**
 * The mark that tells a carrier written for `w:softHyphen` or
 * `w:noBreakHyphen` apart from the same character authored inside `w:t`.
 *
 * Both render identically, so the text alone cannot say which one the source
 * held; the save leg reads this mark to write each back as it was read.
 */
export declare const HYPHEN_ELEMENT_MARK_NAME = "hyphenElement";
type HyphenElementRunContent = TextContent | SoftHyphenContent | NoBreakHyphenContent;
/**
 * The run content a leaf carrying {@link HYPHEN_ELEMENT_MARK_NAME} writes back.
 *
 * Each carrier becomes its element again and any other character stays text.
 * Typing does not normally reach a marked leaf: the mark is not inclusive and
 * neighbouring carriers hold different ids. Ids only repeat when a copy is pasted
 * beside its source or two paragraphs join; a character typed exactly between
 * two such carriers takes the mark, so a letter stays text here and a typed
 * U+00AD or U+2011 saves as the element.
 */
export declare const hyphenElementRunContent: (text: string) => HyphenElementRunContent[];
export {};
