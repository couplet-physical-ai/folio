/**
 * The page every body block is measured and laid out on.
 *
 * Each section states its own sheet, margins and columns, and a header or
 * footer taller than its margin moves the body on the pages that show it. The
 * editor and the headless layout both start from this one answer, so a
 * document paginates the same in either.
 */
import { measureBlocks } from "../layout-engine/measure/measureBlocks.js";
import type { ColumnLayout, FlowBlock, HeaderFooterContent, Layout, LayoutOptions, Measure, PageHeaderFooterRefs, PageMargins } from "../layout-engine/types.js";
import type { SectionProperties } from "../types/document.js";
import { getPageNumbering, type GutterSettings } from "./sectionGeometry.js";
type HeaderFooterContentByRId = ReadonlyMap<string, HeaderFooterContent>;
/** Records each page's authored margins: its header and footer stand on them. */
export declare function attachAuthoredMarginsToLayoutPages(layout: Layout, options: {
    authoredMargins: PageMargins;
    mirrorMargins: boolean;
    sectionPropertiesForMargins: readonly (SectionProperties | undefined)[];
    gutterSettings: GutterSettings | undefined;
}): Layout;
type MeasureBlocksArgs = Parameters<typeof measureBlocks>;
export type BodyPageGeometry = {
    /** The blocks, their section breaks carrying the margins the body gets. */
    readonly blocks: FlowBlock[];
    readonly blockWidths: number[];
    /** Measures the body's blocks, each on the page its section states. */
    readonly measure: (blocks: FlowBlock[], fieldValues: MeasureBlocksArgs[2], inputs?: MeasureBlocksArgs[5]) => Measure[];
    readonly layoutOptions: Pick<LayoutOptions, "pageSize" | "margins" | "pageNumbering" | "columns" | "finalPageSize" | "finalMargins" | "finalColumns" | "finalPageNumbering" | "sectionHeaderFooterRefs" | "sectionFirstPageMargins" | "sectionEvenPageMargins">;
};
type ResolveBodyPageGeometryOptions = {
    blocks: FlowBlock[];
    /** The first section's own page, or the caller's when no section states one. */
    pageSize: LayoutOptions["pageSize"];
    margins: PageMargins;
    columns: ColumnLayout | undefined;
    pageNumbering: ReturnType<typeof getPageNumbering>;
    sections: readonly (SectionProperties | undefined)[];
    finalSection: SectionProperties | undefined;
    settings: GutterSettings | undefined;
    sectionHeaderFooterRefs: PageHeaderFooterRefs[] | undefined;
    /** What the first section's pages show, whichever way the caller found it. */
    header: HeaderFooterContent | undefined;
    footer: HeaderFooterContent | undefined;
    headerContentByRId: HeaderFooterContentByRId | undefined;
    footerContentByRId: HeaderFooterContentByRId | undefined;
};
export declare const resolveBodyPageGeometry: ({ blocks: authoredBlocks, pageSize, margins, columns, pageNumbering, sections, finalSection, settings, sectionHeaderFooterRefs, header, footer, headerContentByRId, footerContentByRId, }: ResolveBodyPageGeometryOptions) => BodyPageGeometry;
export {};
