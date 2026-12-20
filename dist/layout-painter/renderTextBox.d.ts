/**
 * Text Box Renderer
 *
 * Renders text box fragments to DOM. Handles:
 * - Background fill color or linear gradient
 * - Border/outline
 * - Internal padding (margins)
 * - Block content inside the box (using pre-measured data)
 */
import { type NestedTablePlacedMeasure } from "../layout-engine/measure/tableFragmentRows.js";
import type { TableBlock, TextBoxBlock, TextBoxFragment, TextBoxGradientFill, TextBoxMeasure } from "../layout-engine/types.js";
import type { RenderContext } from "./renderUtils.js";
/**
 * CSS class names for text box elements
 */
export declare const TEXTBOX_CLASS_NAMES: {
    textBox: string;
};
/**
 * Options for rendering a text box fragment
 */
export type RenderTextBoxFragmentOptions = {
    document?: Document;
    renderTable?: (block: TableBlock, measure: NestedTablePlacedMeasure, context: RenderContext, document: Document, frameWidth?: number) => HTMLElement;
};
/**
 * The CSS angle of a DrawingML linear gradient over a `width` x `height` box.
 *
 * DrawingML measures `a:lin@ang` clockwise from the positive x axis; CSS
 * measures clockwise from "to top", a quarter turn earlier. A `scaled` angle is
 * stated in the unit square: stretching that square to the box keeps each
 * isoline through the same corners, so the gradient runs perpendicular to the
 * stretched isoline rather than along the stated angle.
 */
export declare function cssLinearGradientAngle(fill: Pick<TextBoxGradientFill, "angle" | "scaled">, width: number, height: number): number;
/**
 * Render a text box fragment to DOM
 */
export declare function renderTextBoxFragment(fragment: TextBoxFragment, block: TextBoxBlock, measure: TextBoxMeasure, context: RenderContext, options?: RenderTextBoxFragmentOptions): HTMLElement;
