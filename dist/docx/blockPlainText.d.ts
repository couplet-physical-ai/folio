/**
 * The one plain-text projection of a block sequence.
 *
 * Every story — body, header, footer, footnote, endnote — reads through here,
 * so a reader, a hash and a comparison all see the same string for the same
 * content. Header and footer text used to come from a separate walk that
 * handled only text runs, silently dropping fields, hyperlinks, tabs, breaks
 * and tracked changes, so the same paragraph read one way in a note and another
 * in a header.
 *
 * Separators carry the structure a reader needs: paragraphs and table rows are
 * newline-separated, cells within a row tab-separated. `getParagraphText` owns
 * everything below block level and reads the accepted tracked-change view.
 */
import type { BlockContent } from "../types/document.js";
/** One entry per accepted block; deleted breaks and table structure resolve together. */
export declare const collectBlockTexts: (blocks: readonly BlockContent[]) => string[];
export declare const blockPlainText: (blocks: readonly BlockContent[]) => string;
