/**
 * Parse-boundary tolerance for `w:numPr` numbering references.
 *
 * A file Word opens must never reach a panic, so a reference that resolves to
 * nothing is repaired here, on both tiers that can carry one: the paragraph and
 * the paragraph style. Downstream code (and `assertStyleNumberingReferences` in
 * particular) can then treat a numbering reference as resolvable.
 *
 * The repair writes the sentinel rather than deleting the `w:numPr`. ECMA-376
 * 17.9.18 reserves `w:numId w:val="0"` for "the removal of numbering properties
 * at a particular level in the style hierarchy"; deleting the element instead
 * removes nothing, it only uncovers the tier below, handing the paragraph its
 * `w:pStyle` numbering or the style its `w:basedOn` numbering. A source that
 * shows no number would come back numbered.
 */
import type { DocumentBody, Endnote, Footnote, HeaderFooter, Style } from "../types/document.js";
import type { NumberingMap } from "./numberingParser.js";
/** The codes this normalisation is reported under, owned here, not at the caller. */
export declare const UNNUMBERED_PARAGRAPH_WARNING: "unnumbered-paragraph";
export declare const UNNUMBERED_STYLE_WARNING: "unnumbered-style";
type NormalizeNumberingReferencesInput = {
    documentBody: DocumentBody;
    numbering: NumberingMap;
    headers?: Map<string, HeaderFooter>;
    footers?: Map<string, HeaderFooter>;
    footnotes?: readonly Footnote[];
    endnotes?: readonly Endnote[];
};
type NormalizeNumberingReferencesResult = {
    unnumberedDanglingReferences: number;
    /** The ids the repaired references named. */
    danglingNumIds: ReadonlySet<number>;
};
export declare const normalizeNumberingReferences: ({ documentBody, numbering, headers, footers, footnotes, endnotes, }: NormalizeNumberingReferencesInput) => NormalizeNumberingReferencesResult;
type NormalizeStyleNumberingReferencesInput = {
    styles: readonly Style[];
    numbering: NumberingMap | undefined;
};
type NormalizeStyleNumberingReferencesResult = {
    /** Style ids whose dangling reference became the "no numbering" sentinel. */
    unnumberedStyleIds: string[];
    /** The ids the repaired references named. */
    danglingNumIds: ReadonlySet<number>;
};
export declare const normalizeStyleNumberingReferences: ({ styles, numbering, }: NormalizeStyleNumberingReferencesInput) => NormalizeStyleNumberingReferencesResult;
export {};
