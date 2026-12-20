import type { PreviewDescriptor } from "../../types/document.js";
import { type ImageRun, type ParagraphBlock, type TableCell, type TableCellMeasure, type TextBoxBlock } from "../types.js";
import type { FloatingImageZone } from "./floatingZones.js";
import { type PlacedTableCellMeasure } from "./tableCellFlow.js";
export type TableCellFloatingImage = {
    src: string;
    preview?: PreviewDescriptor;
    width: number;
    height: number;
    alt?: string;
    transform?: string;
    opacity?: number;
    brightness?: number;
    contrast?: number;
    cropTop?: number;
    cropRight?: number;
    cropBottom?: number;
    cropLeft?: number;
    x: number;
    y: number;
    side: "left" | "right";
    distTop: number;
    distBottom: number;
    distLeft: number;
    distRight: number;
    wrapText?: "bothSides" | "left" | "right" | "largest";
    /** Authored wrap mode; decides whether and how the picture excludes text. */
    wrapType?: ImageRun["wrapType"];
    pmStart?: number;
    pmEnd?: number;
    /** The paragraph and run the picture is anchored in, which name it in a report. */
    anchor: {
        readonly block: ParagraphBlock;
        readonly run: ImageRun;
    };
};
type TableCellFloatingTextBoxOriginOptions = {
    readonly block: TextBoxBlock;
    /** `TableCellFlowState.floatAnchorTop` when the box is reached. */
    readonly anchorTop: number;
    readonly contentWidth: number;
};
/**
 * Where a text box floating in a cell sits, from the cell's content origin:
 * at its offset from the column and from its paragraph's top. Both painters
 * place the box here.
 */
export declare const tableCellFloatingTextBoxOrigin: ({ block, anchorTop, contentWidth, }: TableCellFloatingTextBoxOriginOptions) => {
    x: number;
    y: number;
};
type TableCellFloatingPosition = Pick<TableCellFloatingImage, "x" | "y" | "side">;
export type ResolveTableCellFloatingPosition = (run: ImageRun, paragraphY: number) => TableCellFloatingPosition;
export declare function getTableCellContentWidth(cell: TableCell | undefined, cellMeasure: TableCellMeasure): number;
export declare function getTableCellFloatingImages(cell: TableCell, cellMeasure: PlacedTableCellMeasure, contentWidth: number, resolvePosition?: ResolveTableCellFloatingPosition): TableCellFloatingImage[];
export declare function buildTableCellFloatingZones(floatingImages: TableCellFloatingImage[], contentWidth: number): FloatingImageZone[];
export {};
