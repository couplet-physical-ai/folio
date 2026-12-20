/**
 * Text-box shape helpers: inline effect-extent insets and linear gradient
 * fill resolution.
 */
import type { ImagePadding } from "@stll/docx-core/model";
import type { TextBoxBlock, TextBoxGradientFill } from "../../layout-engine/types.js";
import type { ShapeFill, Theme } from "../../types/document.js";
import type { DeepReadonly } from "../../types/documentModel.js";
/**
 * The `wp:effectExtent` of an inline (`wp:inline`) box, in unrounded pixels.
 *
 * An inline object occupies its extent plus the effect extent on every side,
 * so the box itself sits `l`/`t` inside the space the line gives it. On a
 * `wp:anchor` the position offsets already locate the shape's own extent, so
 * the reservation only affects wrapping and is not applied here.
 */
export declare function inlineEffectExtentPx(wrapType: TextBoxBlock["wrapType"], extent: ImagePadding | undefined): TextBoxBlock["effectExtent"];
/**
 * A linear `a:gradFill` with its stop colors resolved through the theme. A path
 * gradient (`a:path`) is not painted: nothing here places its focus.
 */
export declare function resolveLinearGradientFill(fill: ShapeFill | undefined, theme: DeepReadonly<Theme> | null | undefined): TextBoxGradientFill | undefined;
