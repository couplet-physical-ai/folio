/**
 * Watermark painter — renders the document watermark behind page content.
 *
 * Word stores watermarks as VML shapes inside header parts (the parser
 * captures these into `HeaderFooter.watermark`). On screen we render
 * them as an absolutely-positioned overlay below the content z-index so
 * text and floating images draw over them. The DOM here is intentionally
 * simple (one wrapper + one content element); the visual fidelity comes
 * from CSS transforms rather than mirroring VML's `v:textpath` shape.
 */
import type { DocumentFontFacts } from "../fonts/documentFontFacts.js";
import type { Page } from "../layout-engine/types.js";
import type { Watermark } from "../types/document.js";
export type RenderWatermarkOptions = {
    embeddedFontFamilyMap?: ReadonlyMap<string, string>;
    documentFontFacts?: DocumentFontFacts;
    /** Resolved image src for picture watermarks (`data:` / `blob:` only). */
    imageSrc?: string;
};
/**
 * Build the watermark overlay element for a page. Returns `null` when
 * the watermark is a picture without a resolved `imageSrc` (the
 * relationship-id resolver lives outside the painter; without a src
 * there's nothing visible to draw).
 */
export declare function renderWatermarkLayer(watermark: Watermark, page: Page, doc: Document, options?: RenderWatermarkOptions): HTMLElement | null;
