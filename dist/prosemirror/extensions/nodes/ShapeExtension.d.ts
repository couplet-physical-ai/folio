/**
 * Shape Extension — inline shape node
 *
 * Renders basic shapes (rect, ellipse, line, etc.) as inline SVG elements.
 * Supports fill color, outline, transforms, and selection.
 */
import type { ShapeGeometryAdjustment } from "../../../types/document.js";
import type { ShapeAttrs as SchemaShapeAttrs } from "../../schema/nodes.js";
import type { NodeExtension } from "../types.js";
export type ShapeAttrs = SchemaShapeAttrs;
export declare function sanitizeColor(value: string | null | undefined): string | null;
export declare function sanitizeTransform(value: string | null | undefined): string | null;
export declare function sanitizeSvgId(value: string | null | undefined): string | null;
export declare function sanitizeShapeDimension(value: number | null | undefined, fallback: number): number;
export declare function strokeDashArrayForOutlineStyle(outlineStyle: string | undefined): string | undefined;
type RightBracePaths = {
    fill: string;
    outline: string;
};
export declare function buildRightBracePaths(w: number, h: number, adjustments: readonly ShapeGeometryAdjustment[]): RightBracePaths;
/**
 * Build the `points` string for a polygon-based shape preset.
 *
 * Phase-1 arrow proportions use Word's default `<a:avLst/>` percentages:
 *   - Stem thickness: 40% of the cross-axis extent.
 *   - Head depth: 40% of the main-axis extent.
 *   - Head width spans the full cross-axis extent.
 *
 * Pure and DOM-free so it can be unit tested without a happy-dom / jsdom
 * setup; `createShapeElement` wraps the result in an `<svg:polygon>` node.
 */
export declare function buildShapePolygonPoints(type: string, w: number, h: number): string | null;
type GradientStop = {
    position: number;
    color: string;
};
export declare function parseGradientStops(raw: string | undefined): GradientStop[];
export declare const ShapeExtension: (options?: Partial<Record<string, unknown>> | undefined) => NodeExtension;
export {};
