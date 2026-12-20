/**
 * The one writer of `<w:sdtPr>`.
 *
 * Every content control — block, inline, row and cell — writes its property
 * set here. There used to be three producers: a fallback projection on the
 * block path, a second one on the inline path, and a regex pass over the
 * source's captured bytes that patched an interactive change back into them.
 * The three agreed on nothing in particular, and the patching pass existed
 * only because the replay was the serialization source.
 *
 * It is not any more. `parseSdtProperties` puts every child folio does not
 * model into `SdtProperties.preserved` at its `CT_SdtPr` ordinal, so the model
 * holds the whole element and the writer merges its two halves back in schema
 * order — which `CT_SdtPr` demands, and Word repairs a file that disregards.
 */
import type { SdtProperties } from "../../types/document.js";
/**
 * `<w:sdtPr>` from the model: the modelled children, the preserved ones, in
 * schema order.
 *
 * An empty property set is written as an empty element rather than left out.
 * `<w:sdtPr/>` and no `w:sdtPr` at all are different documents — the first is
 * a richText control that states nothing, the second is markup the schema does
 * not admit under `w:sdt` — and folio used to write the second for both.
 */
export declare const serializeSdtProperties: (props: SdtProperties) => string;
/**
 * `w:sdtEndPr`, replayed when the parse captured it and written from the
 * record otherwise.
 *
 * The record's presence is the element's: `<w:sdtEndPr/>` with no `w:rPr` is
 * what Word writes for most controls and differs from a missing element.
 */
export declare const serializeSdtEndProperties: (properties: SdtProperties) => string;
/** `w:sdtPr` followed by `w:sdtEndPr`, in schema order. */
export declare const serializeSdtPropertyElements: (properties: SdtProperties) => string;
/** The one writer of an SDT wrapper at every content-model level. */
export declare const serializeSdtWrapper: (properties: SdtProperties, contentXml: string) => string;
