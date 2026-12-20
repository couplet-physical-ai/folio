/**
 * Table Renderer
 *
 * Renders table fragments to DOM. Handles:
 * - Multi-row tables split across pages
 * - Cell content (paragraphs within cells)
 * - Column widths and cell spans
 * - Basic cell styling (borders, backgrounds)
 */
import { type TextDirection, type TextDirectionFlow } from "@stll/docx-core/model";
import { type NestedTablePlacedMeasure } from "../layout-engine/measure/tableFragmentRows.js";
import { type VisibleBand } from "../layout-engine/measure/tableVisibleBand.js";
import type { TableBlock, TableFragment, TableMeasure } from "../layout-engine/types.js";
import { type PageGeometry } from "./anchoredImagePosition.js";
import type { RenderContext } from "./renderUtils.js";
/**
 * CSS class names for table elements
 */
export declare const TABLE_CLASS_NAMES: {
    table: string;
    row: string;
    cell: string;
    cellContent: string;
    resizeHandle: string;
    rowResizeHandle: string;
    tableEdgeHandleBottom: string;
    tableEdgeHandleRight: string;
};
/**
 * Quarter turn a text flow puts on cell content.
 *
 * Keyed by flow, not by token: `ST_TextDirection` spells each of these six
 * flows twice, and the two spellings have to turn the same way. `lr` runs
 * bottom-to-top up the left edge, so it turns counter-clockwise; `rl` and
 * `lrV` run down the right edge and turn clockwise. `tb` and `tbV` are the
 * horizontal flows and do not turn at all.
 *
 * Total over the flows on purpose: a flow nobody mapped has to state its turn
 * here rather than silently falling back to horizontal.
 */
declare const CELL_TEXT_ROTATION_DEGREES: {
    readonly tb: 0;
    readonly tbV: 0;
    readonly rl: 90;
    readonly rlV: 90;
    readonly lrV: 90;
    readonly lr: -90;
};
type CellTextRotation = (typeof CELL_TEXT_ROTATION_DEGREES)[TextDirectionFlow];
/** The quarter turn a cell's `w:textDirection` puts on its content. */
export declare const cellTextRotationDegrees: (direction: TextDirection | undefined) => CellTextRotation;
/**
 * Options for rendering a table fragment
 */
export type RenderTableFragmentOptions = {
    document?: Document;
    pageGeometry?: PageGeometry;
};
/**
 * Render a nested table (within a cell or text box), as the box holding it
 * places it. A `visibleBand` builds only the rows that band shows; the table
 * keeps its full height, so the rest of the cell flows the same.
 */
export declare function renderNestedTable(block: TableBlock, measure: NestedTablePlacedMeasure, context: RenderContext, doc: Document, frameWidth?: number, visibleBand?: VisibleBand): HTMLElement;
/**
 * The custom property an adapter sets on the scaled page viewport to the
 * thinnest band that still covers one screen pixel under the zoom (see
 * `tableDevicePixelStyle`). The page is shrunk with `transform: scale(zoom)`,
 * so at fit-width on a phone (zoom about 0.45) a band of
 * `1 / devicePixelRatio` page pixels is under half a device pixel and
 * vanishes; the property keeps it on screen at any zoom.
 */
export declare const TABLE_DEVICE_PIXEL_PROPERTY = "--folio-device-px";
/**
 * The style an adapter puts on the element it scales by `zoom`, so the table
 * rules inside stay at least one device pixel wide on screen.
 *
 * WebKit snaps a box and each background tile to whole device pixels of the
 * unscaled page (`1 / devicePixelRatio` CSS pixels) before the zoom's scale.
 * A band of exactly `1px / (devicePixelRatio × zoom)` lost a fraction of a
 * unit there at most offsets, came out under one screen pixel, and vanished
 * where both its edges rounded to the same screen pixel (a row's bottom rule,
 * the last row's too, at fit-width on a phone). A whole number of units keeps
 * its size through that snapping, so the band is the fewest whole units that
 * cover one screen pixel: `ceil(1 / zoom) / devicePixelRatio` CSS pixels.
 */
export declare const tableDevicePixelStyle: (zoom: number, devicePixelRatio: number) => Record<typeof TABLE_DEVICE_PIXEL_PROPERTY, string>;
/**
 * Render a table fragment to DOM
 *
 * @param fragment - The table fragment to render
 * @param block - The full table block
 * @param measure - The full table measure
 * @param context - Rendering context
 * @param options - Rendering options
 * @returns The table DOM element
 */
export declare function renderTableFragment(fragment: TableFragment, block: TableBlock, measure: TableMeasure, context: RenderContext, options?: RenderTableFragmentOptions): HTMLElement;
export {};
