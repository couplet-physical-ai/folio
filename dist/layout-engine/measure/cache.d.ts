/**
 * Measurement Cache
 *
 * LRU cache for text width measurements and paragraph layout results.
 * Improves performance by avoiding repeated measurements of identical content.
 */
import type { ParagraphBlock, ParagraphMeasure } from "../types.js";
/**
 * Get cached text width or return undefined
 */
export declare function getCachedTextWidth(text: string, font: string, letterSpacing?: number): number | undefined;
/**
 * Store text width in cache
 */
export declare function setCachedTextWidth(text: string, font: string, letterSpacing: number, width: number): void;
/**
 * Clear the text width cache
 */
export declare function clearTextWidthCache(): void;
/**
 * Monotonic generation used by async measurement workers to drop
 * responses that were measured before a cache reset.
 */
export declare function getTextWidthCacheGeneration(): number;
/**
 * Set the maximum size of the text width cache
 */
export declare function setTextCacheSize(size: number): void;
/**
 * Get current text width cache size
 */
export declare function getTextCacheSize(): number;
/**
 * Cached font metrics entry
 */
type FontMetricsEntry = {
    ascent: number;
    descent: number;
    fontBoxAscent: number;
    fontBoxDescent: number;
    lineHeight: number;
    singleLineRatio: number;
};
/**
 * Get cached font metrics or return undefined
 */
export declare function getCachedFontMetrics(fontFamily: string, fontSize: number, bold?: boolean, italic?: boolean, fontVariant?: string): FontMetricsEntry | undefined;
/**
 * Store font metrics in cache
 */
export declare function setCachedFontMetrics(fontFamily: string, fontSize: number, bold: boolean, italic: boolean, metrics: FontMetricsEntry, fontVariant?: string): void;
/**
 * Clear the font metrics cache
 */
export declare function clearFontMetricsCache(): void;
/**
 * Set the maximum size of the font metrics cache
 */
export declare function setFontCacheSize(size: number): void;
/**
 * Get current font metrics cache size
 */
export declare function getFontCacheSize(): number;
/**
 * The cache key of a paragraph: the 128-bit hash of its complete, semantically
 * normalized measurement contract (`serializeParagraphBlock`), so paragraphs
 * that measure alike share a key that holds none of their text.
 */
export declare function hashParagraphBlock(block: ParagraphBlock): string;
/** The measurement contract `hashParagraphBlock` hashes. */
export declare function serializeParagraphBlock(block: ParagraphBlock): string;
/**
 * Get cached paragraph measurement or return undefined
 */
export declare function getCachedParagraphMeasure(block: ParagraphBlock, maxWidth: number): ParagraphMeasure | undefined;
/**
 * Store paragraph measurement in cache
 */
export declare function setCachedParagraphMeasure(block: ParagraphBlock, maxWidth: number, measure: ParagraphMeasure): void;
/**
 * Clear the paragraph measure cache
 */
export declare function clearParagraphMeasureCache(): void;
/**
 * Set the maximum size of the paragraph measure cache
 */
export declare function setParagraphCacheSize(size: number): void;
/**
 * Get current paragraph measure cache size
 */
export declare function getParagraphCacheSize(): number;
/**
 * Clear all measurement caches
 * Call when fonts change, page width changes, or for testing
 */
export declare function clearAllCaches(): void;
/**
 * Bind the caches to the font set the next measurements are taken in. When a
 * face has loaded (or been added or removed) since the cached entries were
 * measured, they are dropped: a width measured in a fallback cannot be served
 * once the face it stood in for is available. Entries measured before the
 * caches were first bound are dropped too: nothing records their font set.
 * Returns whether it cleared.
 */
export declare function syncMeasureCachesToFontSet(fontSet: string): boolean;
/**
 * Rename the font set the cached entries were measured in, without dropping
 * them: for a layout run that has just measured, whose signature now also
 * names the families it measured first. Only valid within the run that bound
 * the caches with {@link syncMeasureCachesToFontSet}, since no face can load
 * during a synchronous run.
 */
export declare function labelMeasureCachesFontSet(fontSet: string): void;
/** Restores every cache's capacity to its default, as a fresh process has it. */
export declare function restoreDefaultCacheSizes(): void;
/**
 * Get total size of all caches
 */
export declare function getTotalCacheSize(): number;
export {};
