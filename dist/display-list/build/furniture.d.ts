/**
 * The four constructs a `Layout` does not carry, and how they reach a page.
 *
 * Page borders, the watermark, the footnote bodies and the header/footer
 * stories are all inputs the caller already holds: the DOM painter takes them
 * from `RenderPageOptions`, and the builder takes the same values in the same
 * shapes. Sharing the shapes is the point — a per-page selection made twice is
 * a selection that can come out two ways, so the painter's own
 * `applySectionHeaderFooterOptions` decides which header, footer and watermark
 * this page gets, and this module only paints what it chose.
 */
import type { RunningStyleReferences } from "../../fields/runningStyleReferences.js";
import type { DocumentFontFacts } from "../../fonts/documentFontFacts.js";
import type { FootnoteContent, HeaderFooterContent, Page } from "../../layout-engine/types.js";
import type { PagePaintLayer } from "../../layout-painter/pagePaintLayers.js";
import { type RenderPageOptions } from "../../layout-painter/renderPage.js";
import type { Theme, Watermark } from "../../types/document.js";
import type { DeepReadonly } from "../../types/documentModel.js";
import type { BuildContext } from "./buildContext.js";
import { type PageBorders } from "./pageBorderPrimitives.js";
import type { PageComposer } from "./regions.js";
/**
 * Everything the builder cannot derive from a `Layout`. Every field is
 * optional, and every one of them means the same thing when absent: the
 * construct is not painted, and it is reported wherever the layout or the
 * caller's `documentFeatures` shows the document had one.
 */
export type PageFurnitureInputs = {
    embeddedFontFamilyMap?: ReadonlyMap<string, string>;
    documentFontFacts?: DocumentFontFacts;
    /**
     * `w:pgBorders` for the section. Absent: no border is painted, and the gap is
     * reported unless `documentFeatures` says the document has none.
     */
    readonly pageBorders?: PageBorders;
    /** Resolves `w:themeColor` on a page border. Absent: authored colours only. */
    readonly theme?: DeepReadonly<Theme> | null;
    /**
     * The watermark for every page with no more specific match in
     * {@link watermarkByHeaderRId}. Absent with that map also absent: no
     * watermark is painted, and the gap is reported unless `documentFeatures`
     * says the document has none.
     */
    readonly watermark?: Watermark;
    /**
     * Per-header-rId watermarks, authoritative when present: a page whose active
     * header carries none paints none, rather than inheriting {@link watermark}.
     */
    readonly watermarkByHeaderRId?: ReadonlyMap<string, Watermark>;
    /**
     * Resolved `data:` source for a picture watermark. Absent: the picture is
     * reported, because the relationship id → asset mapping belongs to the
     * package layer and the builder does no I/O.
     */
    readonly watermarkImageSrc?: string;
    /**
     * The header for every page, or for pages 2+ when `titlePg` is set. Absent
     * with the per-rId map also absent: no header is painted, and a page whose
     * `headerFooterRefs` name one says so through `unsupported`.
     */
    readonly headerContent?: HeaderFooterContent;
    /** The footer counterpart of {@link headerContent}. */
    readonly footerContent?: HeaderFooterContent;
    /** Headers by part relationship id, for section-scoped and even/odd headers. */
    readonly headerContentByRId?: ReadonlyMap<string, HeaderFooterContent>;
    /** Footers by part relationship id. */
    readonly footerContentByRId?: ReadonlyMap<string, HeaderFooterContent>;
    /**
     * Header and footer parts that were read and hold nothing. Absent: a part a
     * page selects and no map carries is reported.
     */
    readonly emptyHeaderFooterRIds?: ReadonlySet<string>;
    /** Body text available to header/footer STYLEREF fields. */
    readonly runningStyleReferences?: RunningStyleReferences;
    /** The first page's header when `titlePg` is set and the layout carries no section refs. */
    readonly firstPageHeaderContent?: HeaderFooterContent;
    /** The first page's footer when `titlePg` is set and the layout carries no section refs. */
    readonly firstPageFooterContent?: HeaderFooterContent;
    /** `w:titlePg` for the first section. Absent: the first page is not special-cased. */
    readonly titlePg?: boolean;
    /** Overrides `w:pgMar`'s `w:header`. Absent: the page's own margin is used. */
    readonly headerDistancePx?: number;
    /** Overrides `w:pgMar`'s `w:footer`. Absent: the page's own margin is used. */
    readonly footerDistancePx?: number;
    /**
     * Footnote bodies by `w:footnote` id. Absent, or missing an id a page
     * carries: the band still opens with its rule and reserves the paginator's
     * height, and the missing bodies are reported.
     */
    readonly footnoteContentById?: ReadonlyMap<number, FootnoteContent>;
};
/**
 * The header, footer and watermark this page paints, chosen by the painter's
 * own rule (`w:titlePg` first-page swap, `w:evenAndOddHeaders`, section-scoped
 * parts) rather than by a second implementation of it. Exported for the PDF
 * audit, which expects on each page what this selects.
 */
export declare const selectForPage: (page: Page, furniture: PageFurnitureInputs) => RenderPageOptions;
/** The page paint layers furniture fills, other than the paper and the body. */
type FurnitureLayer = Exclude<PagePaintLayer, "background" | "body">;
/**
 * Furniture split by where it paints, each part painted into the composer so
 * its regions nest: the header and footer slots and the note band are stories
 * a click can land in.
 */
export type PageFurniturePrimitives = {
    /** By the page paint layer (`PAGE_PAINT_LAYERS`) each part belongs to. */
    readonly layers: Readonly<Record<FurnitureLayer, (composer: PageComposer) => void>>;
    /** The note band, the last of the main document's own content. */
    readonly footnoteBand: (composer: PageComposer) => void;
};
export type PaintPageFurnitureOptions = {
    readonly page: Page;
    readonly furniture: PageFurnitureInputs;
    readonly context: BuildContext;
};
export declare const paintPageFurniture: ({ page, furniture, context, }: PaintPageFurnitureOptions) => PageFurniturePrimitives;
export {};
