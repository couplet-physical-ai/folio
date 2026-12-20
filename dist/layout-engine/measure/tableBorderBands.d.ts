import type { StrokeDashCycle } from "../../display-list/types.js";
import type { CellBorderSpec } from "../types.js";
type CompoundStyle = Extract<CellBorderSpec["authoredStyle"], "double" | `${"thinThick" | "thickThin"}${string}`>;
export declare function hasCompoundTableBorderBands(style: unknown): style is CompoundStyle;
export type TableBorderSide = "top" | "right" | "bottom" | "left";
type TableCellBorderDash = {
    widthPx: number;
    dashArrayPx: StrokeDashCycle;
};
export declare function tableCellBorderDash(border: CellBorderSpec | undefined): TableCellBorderDash | undefined;
/** Stroked dot-dash fills a fixed band, independent of the authored width. */
export declare function tableCellBorderHatch(border: CellBorderSpec | undefined): {
    widthPx: number;
    hatch: {
        readonly pitchPx: 0.96;
        readonly lineWidthPx: 0.32;
        readonly slots: readonly [true, true, true, false, true, false, true, true];
    };
} | undefined;
/**
 * The width a painter strokes a cell edge at; `0` for an edge that paints
 * nothing. Content placement reads `tableCellEdgeInset`, never this.
 */
export declare function tableCellEdgeStrokeWidth(border: CellBorderSpec | undefined): number;
/**
 * The band a cell edge takes inside the cell box. Layout reserves it and
 * every reader places content by it, so the two cannot disagree. A plain
 * styled edge with no positive width (`w:sz="0"`) paints a hairline over
 * the box edge and takes no band.
 */
export declare function tableCellEdgeInset(border: CellBorderSpec | undefined): number;
type Tone = {
    r: number;
    g: number;
    b: number;
    a: 1;
};
export declare function tableCellBorderBands(border: CellBorderSpec | undefined): {
    widthPx: number;
    bands: {
        offsetPx: number;
        widthPx: number;
        color: Tone;
    }[];
} | undefined;
export {};
