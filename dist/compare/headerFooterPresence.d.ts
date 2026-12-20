/**
 * A header or footer only one side of a comparison references.
 *
 * A final section's `w:headerReference` and `w:footerReference` sit outside
 * what a tracked section change (`w:sectPrChange`, CT_SectPrBase) can record,
 * so standard markup cannot track adding or removing one. The comparison
 * instead compares the part against an empty story on the side that lacks it,
 * tracks its content, and keeps the reference on both views. That is exact
 * only where a reference to the empty story renders as no reference at all:
 *
 * - the story is one empty paragraph with no properties, no watermark;
 * - no earlier section states that slot, so the absent reference inherits
 *   nothing (ECMA-376 Part 1, §17.10.5);
 * - the empty paragraph fits between the header (footer) distance and the
 *   top (bottom) margin, so it does not move the body.
 *
 * Anything else is refused, and the comparison reports the section.
 */
import type { Document, FooterReference, HeaderFooterType, HeaderReference, SectionProperties } from "../types/document.js";
export type HeaderFooterKind = "header" | "footer";
export type HeaderFooterSlot = {
    kind: HeaderFooterKind;
    type: HeaderFooterType;
};
/** A final section's header and footer references, by slot. */
export type SectionReferences = {
    headerReferences: HeaderReference[] | undefined;
    footerReferences: FooterReference[] | undefined;
};
export type AbsentReferenceOptions = {
    /** The side without the reference, holding the empty story the comparison made for it. */
    document: Document;
    /** That side's final section. */
    section: SectionProperties;
    slot: HeaderFooterSlot;
    /** The empty story, in `document`. */
    relationshipId: string;
    /** The package whose default paragraph style the result lays the story out in. */
    styles: Document;
};
/** Whether referencing the empty story renders exactly as not referencing one. */
export declare const rendersAsAbsentReference: ({ document, section, slot, relationshipId, styles, }: AbsentReferenceOptions) => boolean;
type ReferenceUnionOptions = {
    kind: HeaderFooterKind;
    /** The base's references. */
    base: readonly HeaderReference[] | undefined;
    /** The target's references, already named by the base's relationship ids. */
    target: readonly HeaderReference[] | undefined;
    /** Whether a reference only `side` states renders as none on the other side. */
    admits: (options: {
        side: "base" | "target";
        slot: HeaderFooterSlot;
        relationshipId: string;
    }) => boolean;
};
/**
 * One reference per slot either side states, each naming the base's story;
 * `null` where both name different stories for one slot, or a one-sided
 * reference would render differently from none.
 */
export declare const unionReferences: ({ kind, base, target, admits, }: ReferenceUnionOptions) => HeaderReference[] | undefined | null;
/** A resolved view's final section, with the package that holds its stories. */
export type ResolvedFinalSection = {
    properties: SectionProperties | undefined;
    document: Document;
};
type FinalSectionAgreementOptions = {
    actual: ResolvedFinalSection;
    /** What the view must reproduce, named by the result's relationship ids. */
    expected: SectionProperties | undefined;
};
/**
 * Whether a resolved view's final section is the expected one: the same
 * properties and references, but for a reference the view adds that names a
 * story rendering there as none.
 */
export declare const finalSectionAgrees: ({ actual, expected, }: FinalSectionAgreementOptions) => boolean;
export {};
