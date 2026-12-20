import { type ParagraphNumberingOverride } from "@stll/docx-core/model";
import type { ExhaustiveFields, ParagraphFormatting } from "../types/document.js";
type ClassifiedParagraphFormattingField = "alignment" | "bidi" | "kinsoku" | "autoSpaceDE" | "autoSpaceDN" | "overflowPunctuation" | "spaceBefore" | "spaceAfter" | "lineSpacing" | "lineSpacingRule" | "snapToGrid" | "beforeAutospacing" | "afterAutospacing" | "spacingExplicit" | "spacingPreservedAttributes" | "indentLeft" | "indentRight" | "indentFirstLine" | "hangingIndent" | "indentPreservedAttributes" | "borders" | "shading" | "tabs" | "keepNext" | "keepLines" | "widowControl" | "pageBreakBefore" | "contextualSpacing" | "numPr" | "numPrFromStyle" | "numberingStyleIndentOverrides" | "numberingChangeXml" | "numberingInsertionXml" | "outlineLevel" | "styleId" | "frame" | "suppressLineNumbers" | "suppressAutoHyphens" | "runProperties" | "runInWithNext" | "preserved";
type ExhaustiveParagraphFormatting = ExhaustiveFields<ParagraphFormatting, ClassifiedParagraphFormattingField>;
/** Only an absent paragraph override leaves numbering wholly to its style. */
export declare const isStyleSourcedParagraphNumbering: (numPr: ParagraphNumberingOverride | null | undefined, numPrFromStyle: ParagraphNumberingOverride | null | undefined) => boolean;
/** Exact fallback-emission instructions for the modeled part of `w:pPr`. */
export type ModeledParagraphFormattingEmission = Readonly<{
    propertiesXml?: string;
    paragraphMarkPropertiesInnerXml?: string;
}>;
/**
 * Resolve paragraph formatting into its exact fallback `w:pPr` instructions.
 * Every input field is classified here so parser capture fingerprints and the
 * serializer cannot drift apart when paragraph formatting grows.
 */
export declare const modelParagraphFormattingEmission: (input: ExhaustiveParagraphFormatting | undefined) => ModeledParagraphFormattingEmission;
type ParagraphPropertySetOptions = {
    formatting: ParagraphFormatting | undefined;
    markPropertiesPrefixXml?: string;
    markPropertiesSuffixXml?: string;
    sectionPropertiesXml?: string;
    propertyChangesXml?: readonly string[];
};
/** Serialize the shared `w:pPr` shape in schema order for all four owners. */
export declare const serializeParagraphPropertySet: ({ formatting, markPropertiesPrefixXml, markPropertiesSuffixXml, sectionPropertiesXml, propertyChangesXml, }: ParagraphPropertySetOptions) => string;
export {};
