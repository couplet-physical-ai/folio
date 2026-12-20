import type { Style, StyleDefinitions } from "../../types/document.js";
export declare const serializeStylesXml: (definitions: StyleDefinitions) => string;
/** The `w:docDefaults` element a style table's defaults serialize to. */
export declare const serializeDocumentDefaults: (definitions: StyleDefinitions) => string;
type LatentStyles = NonNullable<StyleDefinitions["latentStyles"]>;
/**
 * A `w:latentStyles` element carrying the model's defaults around the
 * exceptions the source element listed, which the model does not hold.
 */
export declare const serializeLatentStylesAround: (latent: LatentStyles, exceptions: string) => string;
/** The `w:style` children and attributes the model holds. */
export declare const MODELED_STYLE_CHILDREN: ReadonlySet<string>;
export declare const MODELED_STYLE_ATTRIBUTES: ReadonlySet<string>;
/**
 * Markup the model does not hold, kept from a source definition the style
 * replaces: its unmodeled attributes, spelled for the written element, and its
 * unmodeled children with their `CT_Style` local name (empty for a child of
 * another namespace).
 */
export type StyleSourceMarkup = {
    attributes: readonly string[];
    children: readonly {
        localName: string;
        xml: string;
    }[];
};
export declare const serializeStyle: (style: Style, source?: StyleSourceMarkup) => string;
export {};
