import type { StyleDefinitions, Theme } from "../types/document.js";
import { type DeepReadonly } from "../types/documentModel.js";
export type ImportReferencedStyleDefinitionsOptions = {
    sourceStyles: StyleDefinitions | undefined;
    destinationStyles: StyleDefinitions | undefined;
    sourceTheme: DeepReadonly<Theme> | undefined;
    destinationTheme: DeepReadonly<Theme> | undefined;
    referencedStyleIds: readonly string[];
    reservedStyleIds?: readonly string[];
    materializeDefaultParagraphStyle?: boolean;
    numberingReferenceMap?: ReadonlyMap<number, number>;
};
export type ImportReferencedStyleDefinitionsResult = {
    status: "unchanged" | "imported";
    styles: StyleDefinitions | undefined;
    styleIdMap: ReadonlyMap<string, string>;
    importedStyleIds: readonly string[];
    defaultParagraphStyleId?: string;
    /** Referenced styles only the destination defines; their references are dropped. */
    clearedStyleIds?: ReadonlySet<string>;
} | {
    status: "unalignable";
    detail: string;
};
type ThemeFontSlot = "ascii" | "hAnsi" | "eastAsia" | "cs";
/** Why a source style's formatting cannot be stated in the destination. */
export type StyleMaterializationRefusal = {
    type: "numbering-style";
} | {
    type: "theme-paragraph-formatting";
    property: string;
} | {
    type: "unresolved-theme-color";
    property: "color" | "underline" | "border" | "shading";
} | {
    type: "unresolved-theme-font";
    slot: ThemeFontSlot;
    themeRef: string;
} | {
    type: "divergent-east-asian-theme-font";
    themeRef: string;
} | {
    type: "unstated-property";
    layer: "paragraph" | "run";
    /** `null` when the layer itself is present on one side only. */
    property: string | null;
};
/** Numbering resources in the same transitive closure the style importer owns. */
export declare const styleClosureNumberingReferences: (styles: StyleDefinitions | undefined, referencedStyleIds: readonly string[]) => {
    numId: number;
    level: number;
}[];
/**
 * Add the target style definitions required by a comparison without changing
 * existing package resources. A referenced style is only portable when both
 * packages have the same document defaults and theme: those resources take
 * part in OOXML style resolution even when a style definition itself is new.
 */
export declare const importReferencedStyleDefinitions: ({ sourceStyles: originalSourceStyles, destinationStyles, sourceTheme, destinationTheme, referencedStyleIds, reservedStyleIds, materializeDefaultParagraphStyle, numberingReferenceMap, }: ImportReferencedStyleDefinitionsOptions) => ImportReferencedStyleDefinitionsResult;
export {};
