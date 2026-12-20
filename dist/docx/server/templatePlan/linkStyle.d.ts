import type { AnalyzedDocument } from "./blocks.js";
export type LinkStyle = {
    /** The style id links are written with; null writes them unstyled. */
    styleId: string | null;
    /** The definition the output's styles part takes, or null where the
     *  template's own style serves. Its prefix is the part's. */
    definition: ((prefix: string) => string) | null;
};
/**
 * The style links are written with: the template's Hyperlink style, else
 * one carrying the source's link look, else none.
 */
export declare const linkStyleFor: (template: Pick<AnalyzedDocument, "styles">, source: Pick<AnalyzedDocument, "styles" | "stylesPath" | "stylesXml">) => LinkStyle;
