/**
 * Style Parser - Parse styles.xml with full inheritance resolution
 *
 * Parses all style types (paragraph, character, table, list) with
 * complete basedOn inheritance chain resolution.
 *
 * OOXML Reference:
 * - Style file is at: word/styles.xml
 * - Uses WordprocessingML namespace (w:)
 *
 * Style Cascade (lowest to highest priority):
 * 1. Document defaults (w:docDefaults)
 * 2. Parent style properties (w:basedOn chain)
 * 3. Current style properties
 * 4. Direct formatting in document
 */
import type { Style, StyleDefinitions, StyleType, Theme } from "../types/document.js";
import type { DeepReadonly } from "../types/documentModel.js";
/**
 * Style map keyed by styleId
 */
export type StyleMap = Map<string, Style>;
export type ParsedStylesPackage = {
    styleDefinitions: StyleDefinitions;
    styles: StyleMap;
};
/**
 * Resolve style inheritance chain
 */
export declare function resolveStyleInheritance(style: Style, styleMap: StyleMap, visited?: Set<string>): Style;
/**
 * Parse styles.xml content
 *
 * @param stylesXml - XML content of styles.xml
 * @param theme - Parsed theme for resolving theme references
 * @returns StyleMap with resolved inheritance
 */
export declare function parseStyles(stylesXml: string, theme: DeepReadonly<Theme> | null): StyleMap;
/**
 * Parse complete style definitions including docDefaults
 *
 * @param stylesXml - XML content of styles.xml
 * @param theme - Parsed theme for resolving theme references
 * @returns StyleDefinitions with docDefaults and resolved styles
 */
export declare function parseStyleDefinitions(stylesXml: string, theme: DeepReadonly<Theme> | null, resolvedStyles?: StyleMap): StyleDefinitions;
export declare function parseStylesPackage(stylesXml: string, theme: DeepReadonly<Theme> | null): ParsedStylesPackage;
/**
 * Get the resolved properties for a style
 *
 * @param styleId - Style ID to look up
 * @param styleMap - Style map from parseStyles
 * @returns Resolved style or undefined
 */
export declare function getResolvedStyle(styleId: string, styleMap: StyleMap): Style | undefined;
/**
 * Get the default paragraph style
 */
export declare function getDefaultParagraphStyle(styleMap: StyleMap): Style | undefined;
/**
 * Get the default character style
 */
export declare function getDefaultCharacterStyle(styleMap: StyleMap): Style | undefined;
/**
 * Get all styles of a specific type
 */
export declare function getStylesByType(styleMap: StyleMap, type: StyleType): Style[];
