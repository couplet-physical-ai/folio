import { type ParagraphNumberingOverride, type ResolvedParagraphNumbering } from "@stll/docx-core/model";
export type ParagraphNumberingSources = {
    numPr: ParagraphNumberingOverride | undefined;
    numPrFromStyle: ParagraphNumberingOverride | undefined;
};
export type ParagraphNumberingBoundarySources = {
    numPr: ParagraphNumberingOverride | null | undefined;
    numPrFromStyle: ParagraphNumberingOverride | null | undefined;
};
/** Normalize attr absence at the boundary, while requiring both source tiers. */
export declare const paragraphNumberingSourcesFromBoundary: ({ numPr, numPrFromStyle, }: ParagraphNumberingBoundarySources) => ParagraphNumberingSources;
/** Effective membership is derived; neither source slot becomes an authored override. */
export declare const effectiveParagraphNumbering: ({ numPr, numPrFromStyle, }: ParagraphNumberingSources) => ResolvedParagraphNumbering;
/** A list reference for membership consumers; cancellation and absence are not lists.
 * OOXML defaults an omitted ilvl to zero only within an existing numbering reference.
 */
export declare const effectiveParagraphNumberingReference: (sources: ParagraphNumberingSources) => Exclude<ResolvedParagraphNumbering, {
    readonly kind: "none";
}> | undefined;
declare const PARAGRAPH_NUMBERING_ATTR: unique symbol;
/**
 * The only value a persisted `numPr` attr slot may hold.
 *
 * It is the model's union, minted by {@link paragraphNumberingAttr} and by
 * nothing else. The brand is what makes the mint unavoidable: a
 * `ParagraphFormatting.numPr` read off a model object, or a record assembled
 * by hand, does not carry it and so cannot be assigned to an attr. That is the
 * defect the two tiers kept trading — a model value stored verbatim in an attr
 * (`toProseDoc`'s `_propertyChanges` projection) and an attr value stored
 * verbatim in the model-typed `_originalFormatting`
 * (`paragraphRejectOriginalFormatting`) — each of which read as the other's
 * shape on the far side.
 *
 * Reading needs no unbranding: the brand is a phantom property, so an attr
 * value is already a `ParagraphNumberingOverride` to every consumer.
 */
export type ParagraphNumberingAttr = ParagraphNumberingOverride & {
    readonly [PARAGRAPH_NUMBERING_ATTR]: true;
};
/** Mint the attr value for a stated override: the one model-to-attr crossing. */
export declare const paragraphNumberingAttr: (numbering: ParagraphNumberingOverride) => ParagraphNumberingAttr;
/**
 * The `numPr` that takes a paragraph out of its list. When its style supplies
 * the numbering, the paragraph has to state the cancellation (`w:numId="0"`):
 * clearing the attr would uncover the style tier, and the next save hands the
 * numbering straight back. A cancellation states no level (17.9.18: there is
 * no id left for a level to belong to).
 */
export declare const removedNumberingAttr: (numPrFromStyle: ParagraphNumberingOverride | null | undefined) => ParagraphNumberingAttr | null;
/**
 * The one shape check over a persisted `numPr` attr.
 *
 * The attr validator and the readers that go straight to `node.attrs` share
 * it, so a snapshot shape can be accepted in one place and rejected in the
 * other only by deleting this function.
 *
 * It is deliberately strict. ProseMirror's `computeAttrs` copies whatever a
 * stored document holds into the node without validating, so the pre-union
 * shape — the two `<w:numPr>` slots, where `numId` 0 meant a cancellation —
 * would otherwise arrive as a `numPr` whose `kind` is `undefined`, which every
 * `switch` over the union reads as the arm it is not. Returning `null` for it
 * is what lets the caller refuse.
 *
 * `ilvl` is bounded below and not above: real packages carry levels past the
 * nine the format defines, and docx-core preserves them.
 */
export declare const paragraphNumberingFromAttrValue: (value: unknown) => ParagraphNumberingAttr | null;
/**
 * A paragraph's stated numbering, read straight from an unvalidated attrs
 * record. `null` is the attr's absent state, which is what the node spec's
 * default stores.
 *
 * A value that is present and not a {@link ParagraphNumberingAttr} panics
 * rather than being ignored: it can only come from a document written under an
 * attr schema this build does not read.
 */
export declare const readParagraphNumberingAttr: (value: unknown) => ParagraphNumberingAttr | null;
export {};
