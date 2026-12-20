import type { Node as PMNode } from "prosemirror-model";
import type { TableCellBorders } from "../../types/document.js";
import type { DeepReadonly } from "../../types/documentModel.js";
export type ResolvedVMergeRowBorders = readonly (DeepReadonly<TableCellBorders> | undefined)[];
export declare const setResolvedVMergeRowBorders: (cellNode: PMNode, rowBorders: ResolvedVMergeRowBorders) => void;
export declare const getResolvedVMergeRowBorders: (cellNode: PMNode) => ResolvedVMergeRowBorders | undefined;
