/**
 * Converts document-model TextFormatting (style, paragraph-mark, and list
 * marker run properties) to layout RunFormatting, including theme-font
 * resolution per script slot.
 */
import { type FontAlternates } from "../../fonts/fontAlternates.js";
import type { ListMarkerFormatting, RunFormatting } from "../../layout-engine/types.js";
import type { ParagraphAttrs as PMParagraphAttrs } from "../../prosemirror/schema/nodes.js";
import type { ColorValue, TextFormatting, Theme } from "../../types/document.js";
import type { DeepReadonly } from "../../types/documentModel.js";
type ThemeFontAttributes = DeepReadonly<Omit<NonNullable<TextFormatting["fontFamily"]>, "asciiTheme"> & {
    /** The ProseMirror attr reader validates this against the canonical theme values. */
    asciiTheme?: string;
}>;
export declare const resolveWesternThemeFont: (fontFamily: ThemeFontAttributes, theme?: DeepReadonly<Theme> | null) => string | undefined;
export declare const resolveHAnsiThemeFont: (fontFamily: ThemeFontAttributes, theme?: DeepReadonly<Theme> | null) => string | undefined;
export declare const resolveComplexScriptThemeFont: (fontFamily: ThemeFontAttributes, theme?: DeepReadonly<Theme> | null) => string | undefined;
export declare const resolveEastAsiaThemeFont: (fontFamily: ThemeFontAttributes, theme?: DeepReadonly<Theme> | null) => string | undefined;
export declare function isAutomaticTextColorValue(color: DeepReadonly<ColorValue>): boolean;
/**
 * The numbering symbol's typography: the numbering level's `w:rPr` applied
 * over the paragraph mark's run properties (ECMA-376 §17.9.24, §17.3.1.29).
 * Text runs of the paragraph play no part.
 */
export declare function listMarkerFormattingFor(levelFormatting: DeepReadonly<TextFormatting> | undefined, paragraphMarkFormatting: DeepReadonly<TextFormatting> | undefined, theme: DeepReadonly<Theme> | null | undefined, fontAlternates: FontAlternates | undefined): ListMarkerFormatting | undefined;
export declare function paragraphRunDefaults(pmAttrs: PMParagraphAttrs, theme?: DeepReadonly<Theme> | null, fontAlternates?: FontAlternates): RunFormatting;
export {};
