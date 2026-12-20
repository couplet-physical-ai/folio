import type { SectionStartAdvance } from "../section-breaks.js";
import type { FieldTextValues, FlowBlock, Measure, TableBlock, TableMeasure, TextBoxBlock, TextBoxMeasure } from "../types.js";
import { type FacingTableOffsets } from "./floatingTablePosition.js";
import type { FloatingImageZone } from "./measureParagraph.js";
import { type TableAnchorPageYs } from "./pageAnchoredTable.js";
import type { RaisedTableWrapInputs } from "./raisedTableWrap.js";
import { type TextBoxClearancePageStarts } from "./textBoxClearancePages.js";
export type MeasureBlocksOptions = {
    /** Header/footer tabs may be authored in the page margin, beyond body width. */
    allowEndTabOverflow?: boolean;
    raisedTableWrap?: RaisedTableWrapInputs;
    facingTableOffsets?: FacingTableOffsets;
    /** Where a provisional layout anchored each table held to its page. */
    tableAnchorPageYs?: TableAnchorPageYs;
    textBoxClearancePageStarts?: TextBoxClearancePageStarts;
};
export declare function measureTableBlock(tableBlock: TableBlock, contentWidth: number, fieldValues: FieldTextValues): TableMeasure;
type PhysicalBandPageGeometry = {
    pageWidth: number | number[];
    pageHeight: number | number[];
    marginTop: number | number[];
    marginLeft: number | number[];
    marginRight: number | number[];
    marginBottom: number | number[];
};
type BandPageGeometry = {
    pageWidth?: number | number[];
    pageHeight: number | number[];
    marginLeft?: number | number[];
    marginRight?: number | number[];
    marginBottom: number | number[];
    /** Absolute page X of each block's active column origin. */
    contentLeft?: number | number[];
    physicalPage?: PhysicalBandPageGeometry;
    /** Authored flow-column index occupied by each block. */
    columnIndex?: number | number[];
    /** Authored flow-column count for each block's section. */
    columnCount?: number | number[];
    /** Resolved paginator transition at each section-break block. */
    sectionAdvances?: readonly (SectionStartAdvance | undefined)[];
    facingTableOffsets?: FacingTableOffsets;
};
export declare function isUndecoratedParagraphMark(block: FlowBlock): boolean;
/**
 * Measure a block based on its type.
 */
export declare function measureBlock(block: FlowBlock, contentWidth: number, fieldValues: FieldTextValues, floatingZones?: FloatingImageZone[], cumulativeY?: number, options?: MeasureBlocksOptions): Measure;
export declare function measureTextBoxBlock(tb: TextBoxBlock, fieldValues: FieldTextValues): TextBoxMeasure;
/**
 * Measure all blocks with floating image support.
 *
 * Pre-scans all blocks to find floating images and creates exclusion zones.
 * Then measures each block, passing the zones so paragraphs can calculate
 * per-line widths based on vertical overlap with floating images.
 */
export declare function measureBlocks(blocks: FlowBlock[], contentWidth: number | number[], fieldValues: FieldTextValues, marginTop?: number | number[], pageGeometry?: BandPageGeometry, options?: MeasureBlocksOptions): Measure[];
type MeasureSingleBlockOptions = {
    block: FlowBlock;
    blockWidth: number;
    blockIndex: number;
    fieldValues: FieldTextValues;
};
export declare function measureSingleBlockWithoutFloatingZones({ block, blockWidth, blockIndex, fieldValues, }: MeasureSingleBlockOptions): Measure;
export {};
