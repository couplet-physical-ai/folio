/**
 * Which `w:pPr` fields the editor carries as an EFFECTIVE value, and therefore
 * needs a resolved companion to save correctly.
 *
 * `toProseDoc` seeds a paragraph's formatting attrs with the value the style
 * cascade resolves to, because that is what the editor renders with. A save
 * must write only what the paragraph states itself: an inherited value written
 * back as direct `w:pPr` outranks the style it was read from, and a later edit
 * to that style stops reaching the paragraph. `TableCellAttrs._resolvedBorders`
 * is the same device for the same reason.
 */
import type { ParagraphFormatting } from "../types/document.js";
import type { DeepReadonly } from "../types/documentModel.js";
import type { ParagraphAttrs } from "./schema/nodes.js";
/**
 * How each `w:pPr` field reaches the saved model from paragraph attrs.
 *
 * - `style-resolved-attr`: the named attr holds the effective value, so the
 *   write-back filters it against `ParagraphAttrs._resolvedFormatting`.
 * - `direct-provenance`: the field has its own provenance channel and reader
 *   (`alignmentFromStyle`, `spacingFromDocDefaults`, `numPrFromStyle`, …).
 * - `derived`: not authored; recomputed from another field on load and save.
 * - `original-only`: no editor attr writes it back; it survives through
 *   `ParagraphAttrs._originalFormatting`.
 */
export type ParagraphFieldWriteBack = {
    kind: "style-resolved-attr";
    attr: keyof ParagraphAttrs;
} | {
    kind: "direct-provenance";
} | {
    kind: "derived";
} | {
    kind: "original-only";
};
/**
 * Total over `ParagraphFormatting`, so a new `w:pPr` field cannot land without
 * a decision about how a save tells its authored value from its inherited one.
 */
export declare const PARAGRAPH_FORMATTING_WRITE_BACK: {
    readonly alignment: {
        readonly kind: "direct-provenance";
    };
    readonly bidi: {
        readonly kind: "style-resolved-attr";
        readonly attr: "direction";
    };
    readonly kinsoku: {
        readonly kind: "style-resolved-attr";
        readonly attr: "kinsoku";
    };
    readonly autoSpaceDE: {
        readonly kind: "style-resolved-attr";
        readonly attr: "autoSpaceDE";
    };
    readonly autoSpaceDN: {
        readonly kind: "style-resolved-attr";
        readonly attr: "autoSpaceDN";
    };
    readonly overflowPunctuation: {
        readonly kind: "style-resolved-attr";
        readonly attr: "overflowPunctuation";
    };
    readonly spaceBefore: {
        readonly kind: "direct-provenance";
    };
    readonly spaceAfter: {
        readonly kind: "direct-provenance";
    };
    readonly lineSpacing: {
        readonly kind: "direct-provenance";
    };
    readonly lineSpacingRule: {
        readonly kind: "direct-provenance";
    };
    readonly snapToGrid: {
        readonly kind: "style-resolved-attr";
        readonly attr: "snapToGrid";
    };
    readonly beforeAutospacing: {
        readonly kind: "direct-provenance";
    };
    readonly afterAutospacing: {
        readonly kind: "direct-provenance";
    };
    readonly spacingExplicit: {
        readonly kind: "derived";
    };
    readonly spacingPreservedAttributes: {
        readonly kind: "original-only";
    };
    readonly indentLeft: {
        readonly kind: "style-resolved-attr";
        readonly attr: "indentLeft";
    };
    readonly indentRight: {
        readonly kind: "style-resolved-attr";
        readonly attr: "indentRight";
    };
    readonly indentFirstLine: {
        readonly kind: "style-resolved-attr";
        readonly attr: "indentFirstLine";
    };
    readonly hangingIndent: {
        readonly kind: "direct-provenance";
    };
    readonly indentPreservedAttributes: {
        readonly kind: "original-only";
    };
    readonly borders: {
        readonly kind: "style-resolved-attr";
        readonly attr: "borders";
    };
    readonly shading: {
        readonly kind: "style-resolved-attr";
        readonly attr: "shading";
    };
    readonly tabs: {
        readonly kind: "style-resolved-attr";
        readonly attr: "tabs";
    };
    readonly keepNext: {
        readonly kind: "style-resolved-attr";
        readonly attr: "keepNext";
    };
    readonly keepLines: {
        readonly kind: "style-resolved-attr";
        readonly attr: "keepLines";
    };
    readonly widowControl: {
        readonly kind: "style-resolved-attr";
        readonly attr: "widowControl";
    };
    readonly pageBreakBefore: {
        readonly kind: "style-resolved-attr";
        readonly attr: "pageBreakBefore";
    };
    readonly contextualSpacing: {
        readonly kind: "style-resolved-attr";
        readonly attr: "contextualSpacing";
    };
    readonly numPr: {
        readonly kind: "direct-provenance";
    };
    readonly numPrFromStyle: {
        readonly kind: "derived";
    };
    readonly numberingStyleIndentOverrides: {
        readonly kind: "derived";
    };
    readonly numberingChangeXml: {
        readonly kind: "original-only";
    };
    readonly numberingInsertionXml: {
        readonly kind: "original-only";
    };
    readonly outlineLevel: {
        readonly kind: "style-resolved-attr";
        readonly attr: "outlineLevel";
    };
    readonly styleId: {
        readonly kind: "direct-provenance";
    };
    readonly frame: {
        readonly kind: "original-only";
    };
    readonly suppressLineNumbers: {
        readonly kind: "original-only";
    };
    readonly suppressAutoHyphens: {
        readonly kind: "style-resolved-attr";
        readonly attr: "suppressAutoHyphens";
    };
    readonly runProperties: {
        readonly kind: "original-only";
    };
    readonly runInWithNext: {
        readonly kind: "style-resolved-attr";
        readonly attr: "runInWithNext";
    };
    readonly preserved: {
        readonly kind: "original-only";
    };
};
export type StyleResolvedParagraphField = {
    [Field in keyof typeof PARAGRAPH_FORMATTING_WRITE_BACK]: (typeof PARAGRAPH_FORMATTING_WRITE_BACK)[Field] extends {
        kind: "style-resolved-attr";
    } ? Field : never;
}[keyof typeof PARAGRAPH_FORMATTING_WRITE_BACK];
export declare const STYLE_RESOLVED_PARAGRAPH_FIELDS: StyleResolvedParagraphField[];
/**
 * The part of a resolved style cascade a save needs to keep out of direct
 * `w:pPr`. Narrowed to the governed fields so an ordinary paragraph, whose
 * cascade supplies only spacing, stores nothing at all.
 */
export declare const styleResolvedParagraphFormatting: (resolved: DeepReadonly<ParagraphFormatting> | undefined) => DeepReadonly<ParagraphFormatting> | undefined;
