/**
 * Section handling during pagination: per-section layout configuration,
 * section-break scheduling (in place, next page, odd/even filler pages), and
 * balanced column height for continuous sections.
 */
import type { SectionStart } from "@stll/docx-core/model";
import { createPaginator } from "./paginator.js";
import type { ColumnLayout, FlowBlock, Measure, PageMargins, SectionBreakBlock, SectionPageNumbering } from "./types.js";
export type SectionLayoutConfig = {
    pageSize: {
        w: number;
        h: number;
    };
    margins: PageMargins;
    pageNumbering: SectionPageNumbering;
    columns?: ColumnLayout;
};
export declare const DEFAULT_COLUMNS: ColumnLayout;
export declare const CONTINUE_PAGE_NUMBERING: SectionPageNumbering;
export declare function collectSectionConfigs(blocks: FlowBlock[], initialConfig: SectionLayoutConfig, finalConfig: SectionLayoutConfig): {
    configs: SectionLayoutConfig[];
    breakIndices: number[];
};
/**
 * Estimate the height of a short paragraph-only multi-column section so its
 * final page can use Word-style balanced columns. Sections containing tables,
 * floating blocks, or authored breaks keep the normal bottom-up pagination;
 * those need structure-aware balancing rather than a height estimate.
 */
type BalancedParagraphSectionHeightOptions = {
    blocks: FlowBlock[];
    measures: Measure[];
    startIndex: number;
    endIndex: number;
    incomingSpacing: number;
    columnCount: number;
    availableHeight: number;
};
export declare function balancedParagraphSectionHeight({ blocks, measures, startIndex, endIndex, incomingSpacing, columnCount, availableHeight, }: BalancedParagraphSectionHeightOptions): number | undefined;
/**
 * Handle a section break block.
 * @param block - The section break block (current section's properties)
 * @param paginator - The paginator instance
 * @param nextSectionConfig - Page layout for the NEXT section
 * @param nextSectionType - Break type of the NEXT section (how it starts relative to current)
 */
export declare function handleSectionBreak(_block: SectionBreakBlock, paginator: ReturnType<typeof createPaginator>, nextSectionConfig: SectionLayoutConfig, nextSectionType: SectionStart, nextSectionIndex?: number): void;
export {};
