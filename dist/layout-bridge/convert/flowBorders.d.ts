/**
 * Converts document-model border specifications to layout BorderStyle.
 */
import type { BorderStyle, CellBorderSpec } from "../../layout-engine/types.js";
import type { BorderStyleValue, ColorValue, Theme } from "../../types/document.js";
import type { DeepReadonly } from "../../types/documentModel.js";
/** A parsed border, or the same shape read off ProseMirror attributes. */
export type ConvertibleBorder = DeepReadonly<{
    style?: BorderStyleValue;
    size?: number;
    space?: number;
    color?: ColorValue;
}>;
/**
 * Convert an OOXML BorderSpec to a layout-engine BorderStyle.
 * Shared by paragraph borders, cell borders, and header/footer borders.
 */
export declare function convertBorderSpecToLayout(border: ConvertibleBorder, theme?: DeepReadonly<Theme> | null): BorderStyle | undefined;
/** Preserve authored table cell edge styles that CSS cannot distinguish. */
export declare function convertCellBorderSpecToLayout(border: ConvertibleBorder, theme?: DeepReadonly<Theme> | null): CellBorderSpec | undefined;
