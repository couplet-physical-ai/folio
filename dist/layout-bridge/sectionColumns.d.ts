/**
 * Section-properties → column-layout helper.
 *
 * Sibling to `paged-layout/sectionGeometry.ts` (which owns page size + margin
 * translation). Column geometry lives here so any rendering adapter (React,
 * Vue, etc.) can share the same `SectionProperties` → `ColumnLayout` mapping
 * without re-deriving the twip math. Reuses `twipsToPixels` from the geometry
 * helper so the DPI conversion stays in one place.
 */
import type { ColumnLayout } from "../layout-engine/types.js";
import type { SectionProperties } from "../types/document.js";
/**
 * Extract column layout from section properties.
 * Returns undefined for single-column (default) to avoid unnecessary paginator overhead.
 */
export declare function getColumns(sectionProps: SectionProperties | null | undefined): ColumnLayout | undefined;
