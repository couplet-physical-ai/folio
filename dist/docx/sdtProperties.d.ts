/**
 * Shared parser for Structured Document Tag properties (`w:sdtPr`).
 *
 * One parser feeds the inline (run-level), block-level, row and cell SDT paths
 * so none of them can drift. `CT_SdtPr` goes through the shared child
 * dispatcher: the handler map is total over the children the schema declares
 * (ECMA-376 §17.5.2.38), so a child folio does not model reaches
 * {@link SdtProperties.preserved} instead of falling off the end of a
 * `switch`, and anything undeclared — `w14:checkbox`, `w15:appearance`,
 * `w15:color`, `w15:repeatingSection`, an element a later revision adds — goes
 * there too, because the extension namespaces are not in the Transitional
 * graph at all.
 *
 * `CT_SdtPr` is an `xsd:sequence`, so the sink records the schema ordinal
 * rather than a count of modelled siblings and
 * {@link serializeSdtProperties} merges the two halves back in that order.
 */
import type { PreservedMarkup, SdtProperties } from "../types/document.js";
import { type XmlElement } from "./xmlParser.js";
/**
 * One preserved `w:sdtPr` child by local name, as the source wrote it.
 *
 * The name is resolved, never a spelling: a producer may bind the w14 URI to
 * any prefix, and the local name is what tells `w14:checkbox` from a run's
 * `w:color`, because `CT_SdtPr` declares neither name twice.
 */
export declare const preservedSdtChild: (preserved: PreservedMarkup | undefined, localName: string) => string | undefined;
/** The same set without that child, or `undefined` when nothing is left. */
export declare const withoutPreservedSdtChild: (preserved: PreservedMarkup | undefined, localName: string) => PreservedMarkup | undefined;
/**
 * Whether one preserved child is the element that states the control kind.
 *
 * The writer synthesises a kind marker only when the sink holds none, so a
 * control folio parsed keeps the one its author wrote and a control built in
 * code still gets one; and it is this child, not the whole set, that the
 * modelled interactive state is written back into.
 */
export declare const statesControlKind: (xml: string) => boolean;
/**
 * Direct children of `w:sdt` that sit outside `w:sdtContent`, split by side.
 *
 * Word writes range markers there. A same-named element from another
 * namespace is not one of the structural WordprocessingML children, so it is
 * captured rather than mistaken for `w:sdtPr`, `w:sdtEndPr`, or
 * `w:sdtContent`.
 */
export declare const captureSdtSiblingMarkers: (sdt: XmlElement) => {
    before: string;
    after: string;
};
/**
 * Parse `<w:sdtPr>` (and optional `<w:sdtEndPr>`) into {@link SdtProperties}.
 *
 * Modelled fields drive addressing and template tooling. Everything else —
 * the control-kind element, `w:dataBinding`, `w:label`, `w:tabIndex`,
 * `w:temporary`, `w:rPr`, and every extension-namespace child — lands in
 * {@link SdtProperties.preserved} at its schema ordinal. A modelled child
 * whose value the reader refuses lands there too: `keptUnless` decides by the
 * outcome, because a map keyed by name cannot list the values a reader will
 * not admit.
 */
export declare function parseSdtProperties(sdtPr: XmlElement | null | undefined, sdtEndPr?: XmlElement | null | undefined): SdtProperties;
