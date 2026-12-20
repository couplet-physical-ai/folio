import type { LevelSuffix, ParagraphNumberingOverride } from "@stll/docx-core/model";
import { type NumberingMap } from "../../numberingParser.js";
import type { StyleMap } from "../../styleParser.js";
import type { DocxBlockNumbering } from "./types.js";
export type ParagraphLabel = {
    label: string | null;
    numbering: DocxBlockNumbering | null;
    /**
     * The label as a `REF \n \t` field shows it: number parts and delimiters,
     * without the words of the level text and without a trailing period.
     */
    numberOnly: string | null;
    /** The label as a `REF \n` field shows it: without a trailing period. */
    paragraphNumber: string | null;
    /**
     * The label and what its list puts after it, when the label can stand as
     * text: it reads the same wherever the file is opened. A bullet stands as
     * the character its mark shows. Null for an ordinal or a number in words
     * in a language whose way of writing it is not known.
     */
    asText: {
        label: string;
        suffix: LevelSuffix;
    } | null;
};
/**
 * The numbering a style binds its paragraphs to. A style that names a list
 * without a level takes the level of that list which names the style back
 * (`w:pStyle`), as the consumer that wrote it does.
 */
export declare const styleNumbering: (styleId: string | null, styles: StyleMap, numbering: NumberingMap | null) => ParagraphNumberingOverride | undefined;
export type LabelCounter = {
    next: (paragraph: {
        styleId: string | null;
        numPr: ParagraphNumberingOverride | undefined;
        /** The language the paragraph mark states itself, or null. */
        language?: string | null;
        /** The paragraph ends a section and holds nothing else. */
        holdsOnlySectionMark: boolean;
    }) => ParagraphLabel;
};
type LabelCounterOptions = {
    numbering: NumberingMap | null;
    styles: StyleMap;
    /** The style a paragraph without `w:pStyle` takes. */
    defaultStyleId: string | null;
    /** The language the document defaults give every run. */
    defaultLanguage?: string | null;
};
/** A counter over one story; call `next` for every paragraph in document order. */
export declare const createLabelCounter: ({ numbering, styles, defaultStyleId, defaultLanguage, }: LabelCounterOptions) => LabelCounter;
export {};
