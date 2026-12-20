import type { ParagraphBorders } from "../layout-engine/types.js";
import type { CssBorderStyle } from "../utils/borderCss.js";
/**
 * A CSS border to paint.
 *
 * `style` is the CSS keyword, never an `ST_Border` member and never a
 * DrawingML dash: an outline's dash is translated by `cssBorderStyleForDash`
 * before it reaches a border shorthand, because `border: 1px sysDash #000`
 * invalidates the whole declaration.
 */
type BorderStroke = {
    color?: string | undefined;
    style?: CssBorderStyle | undefined;
    width?: number | undefined;
};
type CssBorderStroke = {
    color: string;
    style: CssBorderStyle;
    width: number;
};
/**
 * Preserve the optical weight of authored subpixel borders. CSS quantizes a
 * fractional border width to one device pixel, so its color carries the
 * fractional coverage while layout keeps the authored width.
 */
export declare const resolveCssBorderStroke: (border: BorderStroke) => CssBorderStroke;
export declare const borderStrokeToCss: (border: BorderStroke) => string;
type ParagraphBorderHorizontalOutsets = {
    left: number;
    right: number;
};
/** Resolve the outer horizontal edges of a paragraph border box. */
export declare const resolveParagraphBorderHorizontalOutsets: (borders: ParagraphBorders, hasHorizontalRule: boolean) => ParagraphBorderHorizontalOutsets;
export {};
