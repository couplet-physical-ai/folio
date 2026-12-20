/**
 * Formatting to CSS Converter
 *
 * Converts OOXML formatting objects (TextFormatting, ParagraphFormatting)
 * to CSS style properties for rendering.
 *
 * Handles ALL formatting properties:
 * - Font: family, size, weight, style
 * - Text: color, background, decoration (underline, strike, double-strike)
 * - Effects: superscript, subscript, small-caps, all-caps
 * - Spacing: letter-spacing
 * - Paragraph: alignment, line-height, margins, padding, borders, background
 */
import type { Properties } from "csstype";
import type { ColorValue } from "../types/colors.js";
import type { BorderSpec, ParagraphFormatting, ShadingProperties, TextDirection, TextFormatting, Theme, UnderlineStyle } from "../types/document.js";
import type { DeepReadonly } from "../types/documentModel.js";
type CSSProperties = Properties<string | number>;
/**
 * Convert TextFormatting to CSS properties for a run/span
 *
 * @param formatting - Text formatting from OOXML
 * @param theme - Theme for resolving colors and fonts
 * @returns React CSSProperties
 */
export declare function textToStyle(formatting: TextFormatting | undefined | null, theme?: DeepReadonly<Theme> | null): CSSProperties;
/**
 * Convert ParagraphFormatting to CSS properties
 *
 * @param formatting - Paragraph formatting from OOXML
 * @param theme - Theme for resolving colors
 * @returns React CSSProperties
 */
export declare function paragraphToStyle(formatting: DeepReadonly<ParagraphFormatting> | undefined | null, theme?: DeepReadonly<Theme> | null): CSSProperties;
/**
 * Convert a BorderSpec to CSS border properties
 *
 * @param border - Border specification
 * @param side - 'Top' | 'Bottom' | 'Left' | 'Right' | '' for all
 * @param theme - Theme for color resolution
 * @returns Partial CSSProperties with border styles
 */
export declare function borderToStyle(border: DeepReadonly<BorderSpec> | undefined | null, side?: "Top" | "Bottom" | "Left" | "Right" | "", theme?: DeepReadonly<Theme> | null): CSSProperties;
/**
 * Convert ShadingProperties to background color
 *
 * @param shading - Shading properties
 * @param theme - Theme for color resolution
 * @returns CSS color string or empty string
 */
export declare function resolveShadingFill(shading: DeepReadonly<ShadingProperties> | undefined | null, theme?: DeepReadonly<Theme> | null): string;
/** The CSS `text-decoration-style` keywords folio paints an underline with. */
export type CssTextDecorationStyle = "solid" | "double" | "dotted" | "dashed" | "wavy";
/**
 * What an authored underline paints as, in CSS.
 *
 * `decorationStyle` is absent for the member that paints no line at all; the
 * caller decides whether that means "omit the decoration" or "inherit".
 * `decorationThickness` is absent wherever the font's own underline weight is
 * what Word draws.
 */
export type UnderlineDecorationCss = {
    readonly decorationStyle?: CssTextDecorationStyle;
    readonly decorationThickness?: string;
};
/**
 * The underline every DOM backend draws when the author named no member.
 *
 * It is also what an underline CSS cannot spell parses back as; see
 * `underlineStyleFromCssDecoration`.
 */
export declare const PLAIN_UNDERLINE: "single";
/**
 * Every `ST_Underline` member's CSS line. The one table: the ProseMirror mark's
 * `toDOM`, the DOM painter and `textToStyle` all render a run from this, so a
 * member cannot paint one line in the editor and another on the page.
 *
 * `none` cancels an underline inherited from the style chain rather than
 * naming a line style, and `text-decoration-style: none` is not a CSS keyword,
 * so that member names no keyword and carries no declarations at all.
 *
 * Where CSS has no keyword for what Word draws, the member is approximated and
 * the approximation is stated here rather than at a call site: `words`
 * underlines the spaces between words too (`text-decoration-skip-ink` skips
 * descender ink, not spaces, and `text-decoration-skip: spaces` never
 * shipped); `wavyDouble` draws two straight lines rather than two wavy ones;
 * `dashLong`, `dotDash` and `dotDotDash` draw the single dash pattern CSS has.
 * The `*Heavy` members and `thick` differ from their plain counterparts in
 * weight only, which the thickness carries, so the line they name is their
 * plain counterpart's.
 */
export declare const UNDERLINE_DECORATION_STYLES: {
    readonly none: undefined;
    readonly single: "solid";
    readonly words: "solid";
    readonly double: "double";
    readonly thick: "solid";
    readonly dotted: "dotted";
    readonly dottedHeavy: "dotted";
    readonly dash: "dashed";
    readonly dashedHeavy: "dashed";
    readonly dashLong: "dashed";
    readonly dashLongHeavy: "dashed";
    readonly dotDash: "dashed";
    readonly dashDotHeavy: "dashed";
    readonly dotDotDash: "dashed";
    readonly dashDotDotHeavy: "dashed";
    readonly wave: "wavy";
    readonly wavyHeavy: "wavy";
    readonly wavyDouble: "double";
};
/**
 * The CSS an authored underline paints with.
 *
 * CSS has no heavy keyword, so a weight is stated as a length: the plain ratio
 * the display list strokes with, times the weight the member's own row carries
 * (`display-list/build/strokes.ts`). Both backends therefore scale the same way
 * with the font size, and which members are heavy is read off the row rather
 * than listed again here, so the page and the editor cannot disagree about it.
 */
export declare const underlineDecorationCss: (style: UnderlineStyle) => UnderlineDecorationCss;
/**
 * The `ST_Underline` member an authored `text-decoration` or
 * `text-decoration-style` value parses back as.
 *
 * The table is many-to-one, so the inverse cannot be: several members share
 * every keyword. It resolves each keyword to that keyword's canonical author,
 * the plain member whose own CSS is exactly the keyword, so a member folio
 * cannot spell in CSS comes back as the sibling it is drawn as: `dottedHeavy`
 * as `dotted`, `words` and `thick` as `single`, `wavyDouble` as `double`. A
 * value naming no keyword folio writes parses as the plain underline.
 */
export declare const underlineStyleFromCssDecoration: (value: string) => UnderlineStyle;
/**
 * Merge multiple CSSProperties objects
 *
 * Later objects override earlier ones for conflicting properties.
 *
 * @param styles - Array of CSSProperties objects
 * @returns Merged CSSProperties
 */
export declare function mergeStyles(...styles: (CSSProperties | undefined | null)[]): CSSProperties;
/**
 * Get CSS for a table cell based on formatting
 *
 * @param formatting - Table cell formatting
 * @param theme - Theme for color resolution
 * @returns CSSProperties for the cell
 */
export declare function tableCellToStyle(formatting: {
    verticalAlign?: "top" | "center" | "bottom";
    textDirection?: TextDirection;
    shading?: DeepReadonly<ShadingProperties>;
    borders?: {
        top?: BorderSpec;
        bottom?: BorderSpec;
        left?: BorderSpec;
        right?: BorderSpec;
    };
    margins?: {
        top?: {
            value: number;
            type: string;
        };
        bottom?: {
            value: number;
            type: string;
        };
        left?: {
            value: number;
            type: string;
        };
        right?: {
            value: number;
            type: string;
        };
    };
} | undefined | null, theme?: DeepReadonly<Theme> | null): CSSProperties;
/**
 * Get CSS for page/section container
 *
 * @param sectionProps - Section properties
 * @returns CSSProperties for the page container
 */
export declare function sectionToStyle(sectionProps: {
    pageWidth?: number;
    pageHeight?: number;
    marginTop?: number;
    marginBottom?: number;
    marginLeft?: number;
    marginRight?: number;
    background?: {
        color?: ColorValue;
    };
} | undefined | null, theme?: DeepReadonly<Theme> | null): CSSProperties;
export {};
