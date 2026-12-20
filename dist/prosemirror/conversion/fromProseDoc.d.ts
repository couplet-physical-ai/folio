import type { Node as PMNode } from "prosemirror-model";
export { marksToTextFormatting } from "../runFormattingFromMarks.js";
import { type StyleEngine } from "../../style-engine/index.js";
import type { BlockContent, Document, StyleDefinitions, TableCell, TableCellFormatting, TableFormatting, TableRow, TableRowFormatting } from "../../types/document.js";
import type { TableAttrs, TableCellAttrs, TableRowAttrs } from "../schema/nodes.js";
/**
 * Whether a record the editor did not change may come back from the base
 * document by reference.
 *
 * `"none"` rebuilds every record out of ProseMirror, which is what folio does
 * today. `"matched"` is the merge against a matched base record; it is declared
 * here because the measurement that tells the two apart has to exist before the
 * merge does, and it panics until it is implemented. An accepted-but-inert
 * value would let a caller believe it had asked for a merge and get a rebuild.
 */
export type ProjectionReuse = "none" | "matched";
/** How the conversion treats records the editor did not change. */
export type FromProseDocOptions = {
    /**
     * The stylesheet authority used to construct the projection. With a parsed package,
     * package source uses its captured definitions; edits to live package.styles do not
     * alter existing definitions. Captured definitions are deeply frozen and shared;
     * package-source saves append live definitions for IDs missing from the capture.
     * Supplied sources follow the same addition rule and must match existing definitions
     * and document defaults. Clone frozen definitions once when authoring a mutable copy.
     * If the parsed package had no styles part, all live definitions are additions.
     */
    stylesheetSource: {
        type: "package";
    } | {
        type: "supplied";
        styles: StyleDefinitions;
    };
    /** Defaults to `"none"`, the only value implemented. */
    reuse?: ProjectionReuse;
};
/** Convert a ProseMirror document to the document model. */
export declare function fromProseDoc(pmDoc: PMNode, baseDocument: Document | undefined, { stylesheetSource, reuse }: FromProseDocOptions): Document;
export declare function tableAttrsToFormatting(attrs: TableAttrs): TableFormatting | undefined;
/**
 * Convert ProseMirror table row attrs to TableRowFormatting
 */
export declare function tableRowAttrsToFormatting(attrs: TableRowAttrs): TableRowFormatting | undefined;
export declare const standaloneTableCellFromProseMirror: (node: PMNode) => TableCell;
/** A table node's rows as the save writes them, vertical merges included. */
export declare const standaloneTableRowsFromProseMirror: (node: PMNode, styleResolver?: StyleEngine | null) => TableRow[];
export declare function tableCellAttrsToFormatting(attrs: TableCellAttrs): TableCellFormatting | undefined;
/**
 * Convert a ProseMirror document back to an array of `BlockContent` blocks
 * (paragraphs, tables, and block-level content controls).
 *
 * Used for converting edited header/footer PM content back to the document
 * model.
 */
export declare function proseDocToBlocks(pmDoc: PMNode, baseContent?: BlockContent[], styles?: NonNullable<Document["package"]>["styles"]): BlockContent[];
