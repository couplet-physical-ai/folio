/**
 * Lay a `.docx` package out to pages without a browser.
 *
 * The editor reaches `Layout` through `controller/layoutPipeline.ts`, which
 * needs an `EditorState`, a painter and a live DOM. Export, agents and CI need
 * the same pages with none of that, so this module walks the four pure stages
 * directly: parse, project to ProseMirror, flatten to flow blocks, measure and
 * paginate.
 *
 * ## The other stories
 *
 * Headers, footers and notes are separate OOXML stories that the editor
 * lays out as their own ProseMirror views, but no conversion needs a view:
 * `convertHeaderFooterToContent`, `buildFootnoteContentMap` and
 * `prepareEndnoteAreas` run the same `toFlowBlocks → measureBlocks` chain the
 * body runs. This entry therefore lays them out too: headers, footers and
 * footnotes come back as {@link HeadlessLayoutResult.furniture}, and endnotes
 * paginate with the body, so an export paints the pages the editor paints
 * rather than bare bodies.
 *
 * What this entry still does not do is push the body down for a header taller
 * than its margin: the editor's margin clearing lives in the controller, and a
 * document whose header overflows its margin will overlap the body here.
 *
 * ## Measurement
 *
 * Layout is only as good as the installed `MeasureProvider`. The caller
 * installs one (`installHeadlessMeasureProvider` for a server, the canvas
 * backend in a browser); this module refuses to guess, because a silently
 * wrong provider produces a plausible layout that is wrong everywhere.
 */
import { Result, type TaggedErrorClass } from "better-result";
import type { Node as PMNode } from "prosemirror-model";
import type { DocumentFeatures } from "./display-list/build/buildDisplayList.js";
import type { PageFurnitureInputs } from "./display-list/build/furniture.js";
import { type FieldClock } from "./fields/fieldClock.js";
import { type EmbeddedFont } from "./fonts/embeddedFonts.js";
import type { Layout } from "./layout-engine/types.js";
import type { BlockLookup } from "./layout-painter/index.js";
import type { Document } from "./types/document.js";
import { type DocxInput } from "./utils/docxInput.js";
/**
 * Constructs the painter takes from render options rather than from `Layout`.
 *
 * Imported from the display-list producer rather than restated, so a feature
 * added there cannot silently go unreported here: the producer derives the
 * shape from its own gap list, and this module has to fill whatever that list
 * names.
 */
export type DocumentPaintFeatures = DocumentFeatures;
/**
 * A story this entry does not paginate, named so a caller can see the hole.
 * Every story is laid out now, so `story` admits none; a story that stops
 * being laid out widens it again, and {@link UNPAGINATED_STORIES} must name it.
 */
export declare const HEADLESS_LAYOUT_GAPS: {
    readonly unpaginatedStory: "unpaginatedStory";
    readonly unsettledFields: "unsettledFields";
    readonly unplacedField: "unplacedField";
};
export type HeadlessLayoutGap = {
    readonly kind: typeof HEADLESS_LAYOUT_GAPS.unpaginatedStory;
    readonly story: never;
    readonly detail: string;
} | {
    /**
     * The layouts ran out before fields and header and footer heights
     * stopped moving. Every field still paints the text it was measured at.
     */
    readonly kind: typeof HEADLESS_LAYOUT_GAPS.unsettledFields;
    readonly layouts: number;
    readonly detail: string;
} | {
    /**
     * A field in a table row split over pages whose line no part of the row
     * holds. It paints its value for the row's first page.
     */
    readonly kind: typeof HEADLESS_LAYOUT_GAPS.unplacedField;
    readonly pmStart: number;
    readonly detail: string;
};
declare const HeadlessLayoutErrorBase: TaggedErrorClass<"HeadlessLayoutError">;
export declare class HeadlessLayoutError extends HeadlessLayoutErrorBase<{
    message: string;
    cause?: unknown;
}> {
}
export type HeadlessLayoutOptions = {
    /** Gap between pages. Only a viewer cares; export passes 0. */
    readonly pageGap?: number;
    /**
     * The instant, time zone and locale every `DATE` and `TIME` field, in any
     * story, is evaluated with. Defaults to {@link DEFAULT_FIELD_CLOCK}, never
     * to the process's clock, zone or locale, so a layout depends only on its
     * arguments.
     */
    readonly clock?: FieldClock;
};
export type HeadlessLayoutResult = {
    readonly layout: Layout;
    /** Block and measure per fragment `blockId`, as the painter expects them. */
    readonly blockLookup: BlockLookup;
    readonly document: Document;
    /**
     * The editable projection the pages were laid out from. Returned because a
     * fragment addresses its content by ProseMirror range, so reading a page's
     * text (`getPageTextFromLayout`) is impossible without it.
     */
    readonly proseDoc: PMNode;
    /**
     * Whether the package authors constructs that reach the editor's painter
     * through render options rather than through `Layout`. A display-list
     * producer cannot see them, and needs to know whether it is reporting a real
     * gap or a construct the document never had.
     */
    readonly documentFeatures: DocumentPaintFeatures;
    /**
     * The page furniture, in the shapes `buildDisplayList` takes: page borders,
     * the watermark, the header and footer stories by relationship id, and the
     * footnote bodies by note id. Spread it into the builder's options and the
     * exported pages carry what the editor's pages carry.
     */
    readonly furniture: PageFurnitureInputs;
    /**
     * The package's own font faces, de-obfuscated. Empty when `fontTable.xml`
     * declares no embedded face, so a backend that finds nothing here knows the
     * document expects host fonts rather than that extraction was skipped.
     */
    readonly embeddedFonts: readonly EmbeddedFont[];
    readonly unsupported: readonly HeadlessLayoutGap[];
};
/**
 * Parse and paginate a package. Fails rather than defaulting when no
 * measurement backend is installed: a layout measured by the wrong provider
 * is wrong in a way no downstream check catches.
 */
export declare const layoutDocxHeadless: (input: DocxInput, options?: HeadlessLayoutOptions) => Promise<Result<HeadlessLayoutResult, HeadlessLayoutError>>;
export {};
