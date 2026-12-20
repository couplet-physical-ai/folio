/**
 * Converts tables, rows, and cells to TableBlocks, and text-box nodes to
 * TextBoxBlocks. The two live together because they are mutually recursive:
 * table cells host text boxes and text boxes host tables.
 */
import type { Node as PMNode } from "prosemirror-model";
import type { TableBlock, TextBoxBlock } from "../../layout-engine/types.js";
import type { FlowConversionOptions } from "./flowConversionShared.js";
type ConvertTableOptions = {
    node: PMNode;
    startPos: number;
    options: FlowConversionOptions;
    opensStory?: boolean;
};
/** Convert a table node to a TableBlock. */
export declare function convertTable({ node, startPos, options, opensStory, }: ConvertTableOptions): TableBlock;
/** Convert a textBox PM node to a TextBoxBlock. */
export declare function convertTextBoxNode(node: PMNode, startPos: number, opts: FlowConversionOptions): TextBoxBlock;
export {};
