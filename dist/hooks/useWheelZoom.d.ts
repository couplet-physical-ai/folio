/**
 * useWheelZoom Hook
 *
 * Enables Ctrl+scroll (or Cmd+scroll on Mac) to zoom in/out.
 * Features:
 * - Configurable zoom range and step
 * - Smooth zoom transitions
 * - Pinch-to-zoom support on trackpads (browsers report pinch as a
 *   `ctrlKey` wheel event)
 * - Zoom reset (Ctrl+0)
 * - Zoom in/out shortcuts (Ctrl++, Ctrl+-)
 *
 * The hook is uncontrolled by default (owns its own zoom state). Pass
 * `getCurrentZoom` to run it controlled: deltas then compose against an external
 * zoom owner (e.g. DocxEditor's viewport-anchored zoom) and the hook only emits
 * through `onZoomChange`, so the two never diverge.
 */
import type { RefObject } from "react";
import type { KeyboardShortcutScope } from "@stll/folio-core/managers/editorShortcuts";
/**
 * Options for useWheelZoom hook
 */
export type UseWheelZoomOptions = {
    /** Initial zoom level (default: 1.0) */
    initialZoom?: number;
    /** Minimum zoom level (default: 0.25) */
    minZoom?: number;
    /** Maximum zoom level (default: 4.0) */
    maxZoom?: number;
    /** Zoom step for each scroll event (default: 0.1) */
    zoomStep?: number;
    /** Whether zoom is enabled (default: true) */
    enabled?: boolean;
    /** Container element ref to attach wheel listener */
    containerRef?: RefObject<HTMLElement | null>;
    /**
     * Live current zoom getter. When provided the hook runs controlled: it reads
     * the current zoom from here (instead of its own state) when computing deltas
     * and only emits the next value through `onZoomChange`. Lets the hook compose
     * with an external zoom owner without a second, divergent source of truth.
     */
    getCurrentZoom?: () => number;
    /** Callback when zoom changes */
    onZoomChange?: (zoom: number) => void;
    /**
     * Which presses the zoom shortcuts (Cmd/Ctrl+0, Cmd/Ctrl++, Cmd/Ctrl+-)
     * answer (default: `"editor"`). `"editor"` answers only a press inside
     * `shortcutRoots`, so a host that docks the editor beside other panes keeps
     * its own bindings elsewhere; `"none"` binds no keyboard listener.
     */
    keyboardShortcuts?: KeyboardShortcutScope;
    /** Elements a press must land inside under the `"editor"` scope. */
    shortcutRoots?: readonly RefObject<HTMLElement | null>[];
    /** Whether to prevent default browser zoom behavior */
    preventDefault?: boolean;
};
/**
 * Return value of useWheelZoom hook
 */
export type UseWheelZoomReturn = {
    /** Current zoom level */
    zoom: number;
    /** Set zoom level directly */
    setZoom: (zoom: number) => void;
    /** Zoom in by step */
    zoomIn: () => void;
    /** Zoom out by step */
    zoomOut: () => void;
    /** Reset zoom to initial level */
    resetZoom: () => void;
    /** Reset zoom to 100% */
    zoomTo100: () => void;
    /** Zoom to fit width */
    zoomToFit: (containerWidth: number, contentWidth: number) => void;
    /** Whether currently at minimum zoom */
    isMinZoom: boolean;
    /** Whether currently at maximum zoom */
    isMaxZoom: boolean;
    /** Zoom percentage (e.g., 100 for zoom level 1.0) */
    zoomPercent: number;
    /** Wheel event handler (for manual attachment) */
    handleWheel: (event: WheelEvent) => void;
    /** Keyboard event handler (for manual attachment) */
    handleKeyDown: (event: KeyboardEvent) => void;
};
/**
 * Preset zoom levels for wheel/keyboard snapping within the shared
 * `[ZOOM_MIN, ZOOM_MAX]` range (see `@stll/folio-core/utils/zoom`).
 */
export declare const ZOOM_PRESETS: number[];
/**
 * React hook for Ctrl+scroll zoom functionality
 */
export declare function useWheelZoom(options?: UseWheelZoomOptions): UseWheelZoomReturn;
/**
 * Get zoom presets
 */
export declare function getZoomPresets(): number[];
/**
 * Find nearest zoom preset
 */
export declare function findNearestZoomPreset(zoom: number): number;
/**
 * Get next zoom preset (for zoom in)
 */
export declare function getNextZoomPreset(zoom: number): number;
/**
 * Get previous zoom preset (for zoom out)
 */
export declare function getPreviousZoomPreset(zoom: number): number;
/**
 * Format zoom level for display
 */
export declare function formatZoom(zoom: number): string;
/**
 * Parse zoom from percentage string
 */
export declare function parseZoom(zoomString: string): number | null;
/**
 * Check if zoom level is at a preset
 */
export declare function isZoomPreset(zoom: number): boolean;
/**
 * Clamp zoom to valid range
 */
export declare function clampZoom(zoom: number, minZoom?: number, maxZoom?: number): number;
