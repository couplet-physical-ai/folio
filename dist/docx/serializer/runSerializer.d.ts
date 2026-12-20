import type { BlockContent, Run, TextFormatting } from "../../types/document.js";
/**
 * Reset the auto-incrementing ID counter. Call before each serialization pass
 * to keep IDs deterministic across saves.
 */
export declare function resetAutoIdCounter(): void;
/** Serialize text body content for shapes/textboxes */
export declare function serializeShapeTextBody(blocks: readonly BlockContent[]): string;
/**
 * Serialize a run to OOXML XML (w:r)
 *
 * @param run - The run to serialize
 * @returns XML string for the run
 */
export declare function serializeRun(run: Run): string;
/**
 * Serialize multiple runs to OOXML XML
 *
 * @param runs - The runs to serialize
 * @returns XML string for all runs
 */
export declare function serializeRuns(runs: Run[]): string;
/**
 * Check if a run has formatting
 */
export declare function hasRunFormatting(run: Run): boolean;
/**
 * Get plain text from a run (for comparison/debugging)
 */
export declare function getRunPlainText(run: Run): string;
/**
 * Create an empty run
 */
export declare function createEmptyRun(): Run;
/**
 * Create a text run
 */
export declare function createTextRun(text: string, formatting?: TextFormatting): Run;
/**
 * Create a break run
 */
export declare function createBreakRun(breakType?: "page" | "column" | "textWrapping", formatting?: TextFormatting): Run;
/**
 * Create a tab run
 */
export declare function createTabRun(formatting?: TextFormatting): Run;
