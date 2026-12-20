/**
 * `w:pgBorders` → four strokes.
 *
 * The painter draws the border as one overlay `div` with `box-sizing:
 * border-box`, so each side's stroke lies inside the overlay box. A display
 * list stroke is centred on its path, so each side is emitted as a line half a
 * thickness inside the box edge, which puts the painted band in the same place.
 *
 * One deliberate divergence, the same one `strokes.ts` already states: the
 * painter floors a `double` border at 3px because browsers collapse a narrower
 * one into a single line. A display list has no device pixel and a PDF strokes
 * the authored width, so the authored width survives here.
 */
import type { Page } from "../../layout-engine/types.js";
import type { RenderPageOptions } from "../../layout-painter/renderPage.js";
import type { Theme } from "../../types/document.js";
import type { DeepReadonly } from "../../types/documentModel.js";
import type { DisplayPrimitive } from "../types.js";
import type { BuildContext } from "./buildContext.js";
/** The section's `w:pgBorders`, as the painter already receives them. */
export type PageBorders = NonNullable<RenderPageOptions["pageBorders"]>;
export type PageBorderPaintOptions = {
    readonly page: Page;
    readonly borders: PageBorders;
    readonly theme?: DeepReadonly<Theme> | null;
    readonly context: BuildContext;
};
/**
 * The four page-border strokes, or nothing when this page does not carry them.
 * `offsetFrom` decides what the box is measured from: `page` insets `w:space`
 * from the paper edge, `text` insets the margin less `w:space` and the stroke
 * itself, so the authored gap between text and border survives a thick rule.
 */
export declare const paintPageBorders: ({ page, borders, theme, context, }: PageBorderPaintOptions) => readonly DisplayPrimitive[];
