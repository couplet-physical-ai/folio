import type { Node as PMNode } from "prosemirror-model";
/**
 * What a row omits, as its placeholders hold it now: column edits move them, and
 * the formatting the row was read with goes stale. Before its cells, this is
 * what places them. After them it stays a statement of no more than the row
 * omits: the row may stop short of the table by more than it states.
 */
export declare const rowGridOmissions: (row: PMNode, statedAfter: number) => {
    gridBefore: number;
    gridAfter: number;
};
