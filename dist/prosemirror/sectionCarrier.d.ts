/**
 * One carrier for a section break.
 *
 * ECMA-376 Part 1 §17.6.18 defines a `w:sectPr` inside a `w:pPr` as the
 * properties of the section that *ends* at that paragraph's mark, and §17.6.17
 * defines the body's trailing `w:sectPr` as the properties of the last section.
 * There is exactly one record per section, so a paragraph either holds that
 * record or it does not: `_sectionProperties` is the whole state.
 *
 * The break type (`w:type`, §17.6.22) is a field of that record, not a second
 * carrier beside it. It is derived here for every reader, so a reader cannot
 * see a type the record does not state, and a writer cannot state a type no
 * record carries.
 *
 * The record's reference identity is load-bearing: the from-leg tells a copy
 * (two halves of a split paragraph over one object) from two authored breaks
 * (two objects, however equal their contents) by it. Every writer below
 * therefore mints once and shares, and never clones.
 *
 * @packageDocumentation
 */
import type { Node as PMNode } from "prosemirror-model";
import type { SectionProperties } from "../types/document.js";
/**
 * `ST_SectionMark` in full (§17.18.77). The list is total over the model union:
 * `sectionBreakTypeOf` returns a record's `SectionStart` as a
 * `SectionBreakType`, so a member missing here fails to compile rather than
 * going typeless to every reader. Which members the *insert* commands offer is
 * a separate, narrower question (`InsertableSectionBreak`).
 */
export declare const SECTION_BREAK_TYPES: readonly [
    "nextPage",
    "nextColumn",
    "continuous",
    "evenPage",
    "oddPage"
];
/** A section start a `w:sectPr` can state. */
export type SectionBreakType = (typeof SECTION_BREAK_TYPES)[number];
/** A break type read off an untrusted boundary (a `data-` attribute, a snapshot). */
export declare const parseSectionBreakType: (value: unknown) => SectionBreakType | null;
/** The section record a paragraph holds, or `null` when it ends no section. */
export declare const sectionPropertiesOf: (paragraph: PMNode) => SectionProperties | null;
/**
 * Whether `paragraph` ends a section and holds nothing else: the editor's
 * shape of `holdsOnlySectionMark`, which states what such a paragraph shows.
 */
export declare const paragraphHoldsOnlySectionMark: (paragraph: PMNode) => boolean;
/**
 * The positions of paragraphs that hold only a copy of a section record: every
 * carrier of a record but its last. The from-leg writes the record on the last
 * carrier alone (`keepTheSectionBreakOnTheLastParagraphThatCarriesIt`), so a
 * resolution that lets the last carrier's mark go must not leave a copy to
 * inherit the section a saved package no longer has.
 */
export declare const sectionRecordCopyPositions: (doc: PMNode) => number[];
/**
 * The break type a section record states, or `null` when it states none.
 *
 * The single derivation every reader goes through. Every producer of a record
 * already validated `w:type` against the enumeration (the parser, the insert
 * commands, the Yjs migration's `parseSectionBreakType`), so the field needs no
 * second check here; declaring the narrower return type is what proves
 * `SECTION_BREAK_TYPES` still covers the model union.
 */
export declare const sectionBreakTypeOf: (properties: SectionProperties | null | undefined) => SectionBreakType | null;
/**
 * Mint the one record a newly inserted break carries.
 *
 * A minted record states only its type: every other setting of the new section
 * is inherited from the section that follows it, which is what a reader of the
 * package does with a `w:sectPr` that omits them.
 */
export declare const mintSectionProperties: (breakType: SectionBreakType) => SectionProperties;
