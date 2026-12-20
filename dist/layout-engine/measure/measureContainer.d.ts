/**
 * Canvas-backed text measurement (the default MeasureProvider).
 *
 * Uses the HTML5 Canvas API to measure text runs and calculate typography
 * metrics. Canvas-based measurement is more accurate and performant than
 * DOM-based approaches. This module touches canvas/`document`/the worker, so it
 * lives off the layout engine's import path: the engine measures through the
 * pure `measureProvider.ts` seam, and a composition root installs this backend
 * via `installCanvasMeasureProvider()` (the React editor and the bun test
 * preload do so).
 *
 * Typography conventions (matching Word behavior):
 * - ascent ≈ fontSize * 0.8 (baseline to top)
 * - descent ≈ fontSize * 0.2 (baseline to bottom)
 * - lineHeight from font metrics (fontBoundingBoxAscent + fontBoundingBoxDescent),
 *   falling back to fontSize * 1.0 (OOXML spec default single spacing)
 */
import type { MeasureProvider } from "./measureProvider.js";
/**
 * Get or create a canvas 2D context for text measurement
 */
export declare function getCanvasContext(): CanvasRenderingContext2D;
/**
 * Reset the canvas context (useful for testing)
 */
export declare function resetCanvasContext(): void;
/**
 * Default provider backed by the canvas measurement functions above.
 */
export declare const canvasMeasureProvider: MeasureProvider;
/**
 * Install the canvas backend as the active MeasureProvider. Called once at each
 * composition root (the React editor's layout pipeline and the bun test
 * preload) before any layout runs. Explicit call, not a module side effect, so
 * importing this module never silently swaps the active provider.
 */
export declare const installCanvasMeasureProvider: () => void;
