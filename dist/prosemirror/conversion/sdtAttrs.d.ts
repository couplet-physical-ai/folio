import type { SdtProperties } from "../../types/document.js";
import type { SdtAttrs } from "../schema/nodes.js";
/**
 * A three-state toggle carried on a `data-` attribute.
 *
 * The attribute is written only when the control states the toggle, so an
 * absent one is `null` — undecided — rather than an off. `=== "true"` alone
 * would answer a two-state question and fold the two together, which is what
 * the `w:showingPlcHdr` and `w:checked` round trips need to keep apart.
 */
export declare const onOffFromDataset: (raw: string | undefined) => boolean | null;
export declare const sdtAttrsFromProperties: (properties: SdtProperties) => SdtAttrs;
export declare const sdtPropertiesFromAttrs: (attrs: SdtAttrs) => SdtProperties;
export declare const sdtPropertiesMatchAttrs: (properties: SdtProperties, attrs: SdtAttrs) => boolean;
export declare const decodeSdtListItems: (rawItems: string) => NonNullable<SdtProperties["listItems"]>;
