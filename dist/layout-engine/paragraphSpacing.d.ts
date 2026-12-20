import { type TableCellGrid } from "./measure/tableCellGrid.js";
import type { FlowBlock, ParagraphBlock, TableBlock } from "./types.js";
type EffectiveParagraphSpacing = Readonly<{
    before: number;
    after: number;
}>;
type CollapseParagraphSpacingOptions = {
    before: number;
    after: number;
};
/** Collapse adjacent paragraph spacing to the larger authored side. */
export declare const collapseParagraphSpacing: ({ before, after, }: CollapseParagraphSpacingOptions) => number;
/** At the start of a later column, flow omits leading paragraph spacing. */
export declare const isAtFollowingColumnStart: (columnIndex: number, isAtRegionStart: boolean) => boolean;
/** Whether a paragraph has no visible run content. */
export declare function isEmptyParagraph(block: ParagraphBlock): boolean;
/** Whether a visually empty paragraph carries authored formatting semantics. */
export declare const isAuthoredEmptyParagraph: (block: ParagraphBlock) => boolean;
/**
 * Resolve leading paragraph spacing after applying the empty-paragraph
 * inherited-spacing collapse rule.
 */
export declare const getParagraphSpacingBefore: (block: ParagraphBlock) => number;
/**
 * Resolve trailing paragraph spacing after applying the empty-paragraph
 * inherited-spacing collapse rule.
 */
export declare const getParagraphSpacingAfter: (block: ParagraphBlock) => number;
/** Resolve empty-paragraph spacing without modifying the authored block. */
export declare const resolveEffectiveParagraphSpacing: (block: ParagraphBlock) => EffectiveParagraphSpacing;
type CellEdgeNeighbors = {
    previous: FlowBlock | undefined;
    next: FlowBlock | undefined;
};
/**
 * Derive sequence-level spacing suppression with structural sharing.
 *
 * Contextual and automatic list spacing affect layout values, not authored
 * OOXML formatting. Only changed branches are cloned; the input tree remains
 * untouched and repeated resolution is idempotent.
 */
export declare const resolveEffectiveParagraphSpacingTree: (blocks: FlowBlock[], cellEdges?: CellEdgeNeighbors) => FlowBlock[];
export declare const paragraphsShareStyle: (previous: ParagraphBlock, current: ParagraphBlock) => boolean;
/** Resolve contextual paragraph spacing across text-anchored tables. */
export declare const resolveFloatingTableAnchorContextualSpacing: (blocks: FlowBlock[]) => FlowBlock[];
/** Resolve the first cell's contextual space before measuring the body story. */
export declare const resolveBodyTableLeadingSpacing: (blocks: FlowBlock[]) => FlowBlock[];
type ResolveTableSpacingOptions = {
    /** The paragraph before a table in the main document story. */
    bodyLead?: ParagraphBlock;
    /**
     * The table is nested in a table cell. Its first row then opens after a row
     * end mark, as every later row does, instead of after a body lead.
     */
    inCell?: boolean;
    grid?: TableCellGrid;
};
/** Derive the effective paragraph spacing of every cell story in a table. */
export declare const resolveTableSpacing: (block: TableBlock, { bodyLead, inCell, grid: measuredGrid, }?: ResolveTableSpacingOptions) => TableBlock;
export {};
