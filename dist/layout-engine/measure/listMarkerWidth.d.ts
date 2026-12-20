/**
 * List marker inline-width resolution.
 *
 * The painter renders the list marker as an inline-block at the start of the
 * first body line. To match Word's rendering (ECMA-376 §17.9.25 — default
 * `w:suff="tab"` after the marker), the inline-block is sized so the body
 * text aligns at the next tab stop. Long markers like "1.1.1." take their
 * natural width and the body follows them.
 *
 * Both the painter (`renderParagraph.ts`) and the measurer (`measureParagraph`)
 * call into this so they agree on the marker's footprint — otherwise long
 * markers overflow the right edge of the first line. The painter applies the
 * returned value as a fixed inline width; the measurer subtracts the same value from
 * the first line's available width.
 */
import type { ParagraphBlock } from "../types.js";
import type { FontStyle } from "./measureTypes.js";
/**
 * OOXML default `w:defaultTabStop` (§17.6.13) when settings.xml omits it.
 * 720 twips = 0.5 inch = 48 CSS px at 96 DPI. Folio doesn't currently parse
 * settings.xml; documents that override this fall back to the OOXML default.
 */
export declare const DEFAULT_TAB_STOP_TWIPS = 720;
/**
 * Marker font resolution per ECMA-376 §17.9: the numbering level's `w:rPr`
 * over the paragraph mark's run properties (`attrs.listMarkerFormatting`,
 * resolved by the bridge), then paragraph and document defaults. The text runs
 * of the paragraph do not format its number.
 */
export declare function resolveListMarkerFont(block: Pick<ParagraphBlock, "attrs">): {
    embeddedFontFamilyMap?: ReadonlyMap<string, string>;
    documentFontFacts?: NonNullable<FontStyle["documentFontFacts"]>;
    fontFamily: string;
    alternateFontFamily?: string;
    hAnsiFontFamily?: string;
    hAnsiAlternateFontFamily?: string;
    fontSize: number;
    bold?: boolean;
    italic?: boolean;
    rtl?: boolean;
    color?: string;
};
/**
 * Compute the marker's inline-block width in pixels, or 0 if the paragraph
 * has no rendered marker.
 *
 * Honors:
 *  - hanging indent — body wraps at `indentLeft`, marker sits at
 *    `indentLeft - hanging`. Width is `hanging` so the marker fills the slot.
 *  - `w:suff` (§17.9.25): `nothing` → natural width, `space` → natural +
 *    a fixed fraction of an em at the marker's size, whatever its face,
 *    `tab` (default) → grow to the next tab stop. A hanging
 *    indent remains the minimum footprint so body text cannot enter the
 *    marker slot.
 *  - `w:tabs` on the paragraph (its style and numbering level's stops merged
 *    in): non-`clear`/non-`bar` stops past the marker. `bar` (§17.3.1.37) is
 *    a vertical line and doesn't advance the cursor. A stop inside the
 *    hanging slot, past the marker, takes precedence over the hanging indent.
 *  - default tab grid: stops at multiples of `DEFAULT_TAB_STOP_TWIPS`,
 *    anchored at 0 (start of body content area, NOT `w:ind`).
 *
 * Word interleaves the two — both custom tabs and default-grid stops are
 * candidates; the closest stop past the marker wins (§17.6.13: the default
 * grid is not erased by custom tabs, just augmented).
 */
export declare function getListMarkerInlineWidth(block: ParagraphBlock): number;
/** Paint-only offset that places the marker around its authored list anchor. */
export declare function getListMarkerVisualOffset(block: ParagraphBlock): number;
