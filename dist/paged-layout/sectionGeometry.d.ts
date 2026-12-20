import type { PageMargins, SectionPageNumbering } from "../layout-engine/types.js";
import type { DocumentSettings, SectionProperties } from "../types/document.js";
import type { DeepReadonly } from "../types/documentModel.js";
export declare const DEFAULT_PAGE_WIDTH_PX = 816;
export declare const DEFAULT_PAGE_HEIGHT_PX = 1056;
export declare const DEFAULT_BODY_MARGIN_PX = 96;
export declare const DEFAULT_HEADER_FOOTER_DISTANCE_PX = 48;
export declare const twipsToPixels: (twips: number) => number;
/**
 * Convert an offset-like twip dimension to px. Explicit 0 is meaningful for
 * page margins and header/footer distances; only absence should use fallback.
 */
export declare const twipsToPxOr: (twips: number | null | undefined, fallbackPx: number) => number;
export declare const getPageSize: (sectionProps: DeepReadonly<SectionProperties> | null | undefined) => {
    w: number;
    h: number;
};
/** The document settings that decide which margin a section's gutter joins. */
export type GutterSettings = Pick<DocumentSettings, "gutterAtTop">;
/**
 * Add a section's `w:pgMar/@w:gutter` (§17.6.11) to the margin it binds. The
 * gutter is extra space for binding, so the text area loses it: it joins the
 * left margin, the right one under `w:rtlGutter` (§17.6.16), or the top one
 * when the document sets `w:gutterAtTop` (§17.15.1.50). A negative top margin
 * is an exact inset measured by its magnitude, which the gutter widens too.
 * Under `w:mirrorMargins` the paginator swaps the side margins of an even
 * page, so a side gutter stays on the inside edge of facing pages.
 */
export declare const withGutter: <T extends Pick<PageMargins, "top" | "left" | "right">>(margins: T, sectionProps: DeepReadonly<Pick<SectionProperties, "gutter" | "rtlGutter">> | null | undefined, settings: GutterSettings | null | undefined) => T;
/** A section's page margins in px, its gutter included (see {@link withGutter}). */
export declare const getMargins: (sectionProps: DeepReadonly<SectionProperties> | null | undefined, settings: GutterSettings | null | undefined) => PageMargins;
export declare const getPageNumbering: (sectionProps: SectionProperties | null | undefined) => SectionPageNumbering;
