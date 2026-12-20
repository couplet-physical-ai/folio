/**
 * Swappable text-measurement seam.
 *
 * Holds the provider interface, the active-provider registry, and the four
 * public delegators the layout engine measures through. This module is pure:
 * it never imports the canvas backend, so the engine's import graph stays
 * canvas-free. The default provider throws — a composition root must install a
 * concrete backend first (the React editor and the bun test preload call
 * `installCanvasMeasureProvider()`).
 */
import type { FontMetrics, FontStyle, RunMeasurement, TextMeasurement } from "./measureTypes.js";
/**
 * Swappable text-measurement backend. A canvas implementation is installed at
 * the composition roots; a Rust/WASM or headless provider can be installed via
 * `setMeasureProvider` without the layout engine importing canvas directly.
 */
export type MeasureProvider = {
    getFontMetrics: (style: FontStyle) => FontMetrics;
    measureTextWidth: (text: string, style: FontStyle) => number;
    measureText: (text: string, style: FontStyle) => TextMeasurement;
    measureRun: (text: string, style: FontStyle) => RunMeasurement;
};
export declare const getMeasureProvider: () => MeasureProvider;
export declare const setMeasureProvider: (provider: MeasureProvider) => void;
export declare const resetMeasureProvider: () => void;
export declare const getFontMetrics: (style: FontStyle) => FontMetrics;
export declare const measureTextWidth: (text: string, style: FontStyle) => number;
export declare const measureText: (text: string, style: FontStyle) => TextMeasurement;
export declare const measureRun: (text: string, style: FontStyle) => RunMeasurement;
type MeasurePositionedRunOptions = {
    text: string;
    style: FontStyle;
    trailingAutomaticSpacingPx?: number;
};
export declare const measurePositionedRun: ({ text, style, trailingAutomaticSpacingPx, }: MeasurePositionedRunOptions) => RunMeasurement;
export {};
