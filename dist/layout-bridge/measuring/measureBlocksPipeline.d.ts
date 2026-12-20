/**
 * Floating-aware block measurement pipeline (adapter-facing surface).
 *
 * Upstream exposes a generic `measureBlocksWithFloats(blocks, contentWidth,
 * measureBlock, pageGeometry)` orchestrator: it pre-scans blocks for floating
 * exclusion zones, groups co-located floats, then walks the blocks calling a
 * caller-supplied `measureBlock` with the active zones + cumulative Y.
 *
 * @packageDocumentation
 * @public
 */
/**
 * Page geometry (CSS px) used to resolve page/margin-relative anchored objects
 * into content-area coordinates — currently the vertical anchor of a top-pinned
 * `topAndBottom` band. Structurally identical to the painter's `PageGeometry`,
 * declared here rather than imported because layout-bridge must not import from
 * layout-painter (arch boundary); both paths resolve to identical positions.
 *
 * @public
 */
export type FloatPageGeometry = {
    pageWidth: number;
    pageHeight: number;
    marginLeft: number;
    marginTop: number;
    marginRight: number;
    marginBottom: number;
    contentWidth: number;
    contentHeight: number;
};
