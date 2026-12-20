/**
 * Table fragments → primitives.
 *
 * Order per cell is fixed here rather than left to a backend: background,
 * borders, content, diagonals. `renderTable.ts` gets that order from CSS
 * (a background paints under its own border, a `z-index: 1` diagonal over the
 * content); nothing in a display list would reproduce it by accident. What
 * floats out of a cell paints after every cell of its table, above them all,
 * as the painter's `z-index: 10` floating layers do.
 *
 * One deliberate divergence from the painter: `renderCellDiagonalBorder`
 * (`renderTable.ts:533`) emulates a diagonal with a rotated bar whose dash
 * pattern is a CSS gradient. Here it is a real diagonal `line` with the
 * authored stroke pattern, so a backend draws a line rather than reverse
 * engineering a gradient.
 */
import { type NestedTablePlacedMeasure } from "../../layout-engine/measure/tableFragmentRows.js";
import { type VisibleBand } from "../../layout-engine/measure/tableVisibleBand.js";
import type { TableBlock, TableFragment, TableMeasure, TextBoxBlock, TextBoxFragment, TextBoxMeasure } from "../../layout-engine/types.js";
import { type PageGeometry } from "../../layout-painter/anchoredImagePosition.js";
import type { BuildContext } from "./buildContext.js";
import { type PageComposer } from "./regions.js";
/**
 * Paints of content floating out of table cells, held back until the table's
 * cells, rows and diagonals are painted: floating content paints above all of
 * them, as an in-front-of-text object sits over the text and the page
 * painter's floating layers sit above later cells.
 */
type FloatingLayer = ((composer: PageComposer) => void)[];
type PaintTextBox = (options: {
    readonly composer: PageComposer;
    readonly fragment: TextBoxFragment;
    readonly block: TextBoxBlock;
    readonly measure: TextBoxMeasure;
    readonly context: BuildContext;
}) => void;
export type TableBlockPaintOptions = {
    readonly composer: PageComposer;
    /**
     * The enclosing table's floating layer, for a table nested in a cell; a
     * table without one paints its floating content after its cells.
     */
    readonly floatingLayer?: FloatingLayer;
    readonly block: TableBlock;
    /** The table as the box holding it places it. */
    readonly measure: NestedTablePlacedMeasure;
    readonly xPx: number;
    readonly yPx: number;
    readonly context: BuildContext;
    readonly paintTextBox: PaintTextBox;
    readonly visibleBand?: VisibleBand | undefined;
};
/** A table nested in a cell or box, as the box holding it places it. */
export declare const paintTableBlock: ({ composer, floatingLayer, block, measure, xPx, yPx, context, paintTextBox, visibleBand, }: TableBlockPaintOptions) => void;
export type TablePaintOptions = {
    readonly composer: PageComposer;
    /** The page a body table is on; story tables resolve no page anchors. */
    readonly pageGeometry: PageGeometry | undefined;
    readonly fragment: TableFragment;
    readonly block: TableBlock;
    readonly measure: TableMeasure;
    readonly context: BuildContext;
    readonly paintTextBox: PaintTextBox;
};
/**
 * A table fragment's primitives. A fragment that cuts a row mid-content wraps
 * its rows in a `clipGroup` and starts them `topClip` px higher, which is what
 * the painter's negative row-stack offset plus `overflow: hidden` does.
 */
export declare const paintTableFragment: ({ composer, pageGeometry, fragment, block, measure: tableMeasure, context, paintTextBox, }: TablePaintOptions) => void;
export {};
