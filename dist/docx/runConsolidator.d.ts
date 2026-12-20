/**
 * Run Consolidator - Merge consecutive runs with identical formatting
 *
 * DOCX files often contain many small runs with the same formatting,
 * created by Word for various reasons (spell checking, revision tracking,
 * cursor positioning, etc.). This causes:
 * - 252+ tiny <span> elements instead of a few
 * - Poor editing UX (cursor jumps between spans)
 * - Performance issues
 *
 * This module provides utilities to consolidate runs with identical
 * formatting into single runs, reducing fragmentation.
 */
import type { Hyperlink, Paragraph, ParagraphContent, Run } from "../types/document.js";
export { formattingEquals, isTextOnlyRun, runsMergeable, } from "@stll/docx-core/ops";
/**
 * Consolidate an array of runs by merging consecutive runs with identical formatting
 *
 * @param runs - Array of runs to consolidate
 * @returns Consolidated array with fewer, larger runs
 */
export declare function consolidateRuns(runs: Run[]): Run[];
/**
 * Consolidate runs within a paragraph content array
 *
 * This handles the full paragraph structure, consolidating runs while
 * preserving hyperlinks, bookmarks, and fields as merge boundaries.
 */
export declare function consolidateParagraphContent(content: Hyperlink["children"]): Hyperlink["children"];
export declare function consolidateParagraphContent(content: ParagraphContent[]): ParagraphContent[];
/**
 * Consolidate all runs within a paragraph
 *
 * @param paragraph - Paragraph to consolidate
 * @returns New paragraph with consolidated runs
 */
export declare function consolidateParagraph(paragraph: Paragraph): Paragraph;
/**
 * Get the number of runs in a paragraph (for debugging/metrics)
 */
export declare function countRuns(paragraph: Paragraph): number;
/**
 * Calculate the consolidation ratio (reduction in number of runs)
 * Useful for debugging and metrics
 */
export declare function getConsolidationStats(originalParagraphs: Paragraph[], consolidatedParagraphs: Paragraph[]): {
    originalRunCount: number;
    consolidatedRunCount: number;
    reductionPercentage: number;
};
