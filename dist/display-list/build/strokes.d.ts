/**
 * Border, outline and decoration strokes.
 *
 * One deliberate divergence from `layout-painter/borderStroke.ts`: that helper
 * encodes a sub-pixel border width as a `color-mix` alpha because CSS quantizes
 * a fractional border to one device pixel. A display list has no device pixel,
 * and a PDF strokes 0.4pt natively, so the authored fractional width and the
 * plain colour survive here. Everything else (colour/width defaults) is taken
 * from the painter's helper so the two cannot drift.
 *
 * Three vocabularies reach this module and each one has its own table. They
 * shared a single string-keyed lookup before, which is why `dash` resolved the
 * same whether it arrived as a CSS `border-style`, a DrawingML preset dash or
 * a `text-decoration-style`, and why every member no vocabulary spelled the
 * same way (`lgDashDot`, `sysDot`, `dottedHeavy`, …) fell through to a plain
 * line without anything able to say which table was short. Each table is total
 * over its own union at compile time, so a member can only be added with a
 * decision attached.
 */
import type { PresetLineDashVal, UnderlineStyle } from "@stll/docx-core/model";
import { type CssBorderStyle } from "../../utils/borderCss.js";
import type { DisplayStroke, DisplayStrokePattern } from "../types.js";
/** A pattern, or the absence of a line: an edge that paints nothing. */
type StrokePattern = DisplayStrokePattern | "none";
type BorderInput = {
    color?: string | undefined;
    style?: CssBorderStyle | undefined;
    width?: number | undefined;
};
/**
 * Every CSS `border-style` folio paints, as a display-list pattern.
 *
 * Callers that paint a bevel emit its parallel strokes before using this
 * table. Otherwise the bevelled keywords fall back to a plain line.
 */
export declare const CSS_BORDER_STROKE_PATTERNS: {
    readonly none: "none";
    readonly solid: "solid";
    readonly double: "double";
    readonly dotted: "dotted";
    readonly dashed: "dashed";
    readonly groove: "solid";
    readonly ridge: "solid";
    readonly inset: "solid";
    readonly outset: "solid";
};
/**
 * Every `ST_PresetLineDashVal` member, as a display-list pattern.
 *
 * DrawingML distinguishes dash length (`lgDash`) and the system patterns
 * (`sysDash`) from the plain ones; a display list has three periodic patterns,
 * so the distinction collapses to dotted or dashed. It collapses here, once,
 * rather than at whichever consumer happened to know the spelling.
 */
export declare const PRESET_DASH_STROKE_PATTERNS: {
    readonly solid: "solid";
    readonly dot: "dotted";
    readonly dash: "dashed";
    readonly lgDash: "dashed";
    readonly dashDot: "dashed";
    readonly lgDashDot: "dashed";
    readonly lgDashDotDot: "dashed";
    readonly sysDash: "dashed";
    readonly sysDot: "dotted";
    readonly sysDashDot: "dashed";
    readonly sysDashDotDot: "dashed";
};
/**
 * Every `ST_Underline` member the model carries, one row per member.
 *
 * The three fields are one decision and belong on one line: `wavyDouble` is
 * Word's two waves, which is the `wavy` pattern drawn twice rather than the
 * `double` pattern, so a reader who has the pattern without the count has half
 * the member. `double` is one stroke, because the display list's `double`
 * pattern already carries the second rule and the gap between them. CSS can
 * draw neither two waves nor `words`, so the editor approximates them; the page
 * and the PDF do not have to.
 *
 * Word draws `thick` and the seven `*Heavy` members at twice the rule the font
 * asks for, and the rest at the plain rule. Without the weight the display list
 * strokes every member at the plain thickness, so `dottedHeavy` and `dotted`
 * come out as the same line on the page and in the PDF while the editor draws
 * them apart. The DOM spells this same weight as a
 * `text-decoration-thickness` length (`utils/formatToStyle.ts`), so which
 * members are heavy is decided here and nowhere else.
 *
 * `none` states no decoration: a run whose underline says so paints nothing,
 * and its weight and stroke count are the plain ones by default rather than by
 * decision.
 */
export declare const UNDERLINE_STROKES: {
    readonly none: {
        readonly pattern: "none";
        readonly weight: 1;
        readonly strokes: 1;
    };
    readonly single: {
        readonly pattern: "solid";
        readonly weight: 1;
        readonly strokes: 1;
    };
    readonly words: {
        readonly pattern: "solid";
        readonly weight: 1;
        readonly strokes: 1;
    };
    readonly double: {
        readonly pattern: "double";
        readonly weight: 1;
        readonly strokes: 1;
    };
    readonly thick: {
        readonly pattern: "solid";
        readonly weight: 2;
        readonly strokes: 1;
    };
    readonly dotted: {
        readonly pattern: "dotted";
        readonly weight: 1;
        readonly strokes: 1;
    };
    readonly dottedHeavy: {
        readonly pattern: "dotted";
        readonly weight: 2;
        readonly strokes: 1;
    };
    readonly dash: {
        readonly pattern: "dashed";
        readonly weight: 1;
        readonly strokes: 1;
    };
    readonly dashedHeavy: {
        readonly pattern: "dashed";
        readonly weight: 2;
        readonly strokes: 1;
    };
    readonly dashLong: {
        readonly pattern: "dashed";
        readonly weight: 1;
        readonly strokes: 1;
    };
    readonly dashLongHeavy: {
        readonly pattern: "dashed";
        readonly weight: 2;
        readonly strokes: 1;
    };
    readonly dotDash: {
        readonly pattern: "dashed";
        readonly weight: 1;
        readonly strokes: 1;
    };
    readonly dashDotHeavy: {
        readonly pattern: "dashed";
        readonly weight: 2;
        readonly strokes: 1;
    };
    readonly dotDotDash: {
        readonly pattern: "dashed";
        readonly weight: 1;
        readonly strokes: 1;
    };
    readonly dashDotDotHeavy: {
        readonly pattern: "dashed";
        readonly weight: 2;
        readonly strokes: 1;
    };
    readonly wave: {
        readonly pattern: "wavy";
        readonly weight: 1;
        readonly strokes: 1;
    };
    readonly wavyHeavy: {
        readonly pattern: "wavy";
        readonly weight: 2;
        readonly strokes: 1;
    };
    readonly wavyDouble: {
        readonly pattern: "wavy";
        readonly weight: 1;
        readonly strokes: 2;
    };
};
export type ResolveStrokeResult = {
    readonly stroke?: DisplayStroke;
    /** The authored colour, when it could not be parsed. Report it, do not paint. */
    readonly unresolvedColor?: string;
};
/**
 * Turn an authored CSS border into a paintable stroke. `undefined` stroke means
 * "draw nothing": an explicit `none` style or a colour
 * this producer cannot resolve.
 */
export declare const resolveBorderStroke: (border: BorderInput) => ResolveStrokeResult;
type OutlineInput = {
    color?: string;
    dash?: PresetLineDashVal;
    width?: number;
};
/** Turn a shape or text-box outline into a paintable stroke. */
export declare const resolveOutlineStroke: (outline: OutlineInput) => ResolveStrokeResult;
export declare const underlinePattern: (style: UnderlineStyle | undefined) => StrokePattern;
export declare const underlineWeight: (style: UnderlineStyle | undefined) => number;
export declare const underlineStrokeCount: (style: UnderlineStyle | undefined) => number;
export {};
