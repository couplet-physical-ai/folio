import type { Node as PMNode } from "prosemirror-model";
/** Resolve absolute cell preferences for an unbounded fixed-layout grid (§17.4.53). */
export declare const fixedTableColumnWidths: (table: PMNode, grid: readonly number[]) => readonly number[];
