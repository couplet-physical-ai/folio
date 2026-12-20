import type { EditorState } from "prosemirror-state";
export type TableRowRevisionAttr = {
    revisionId: number;
    author?: string;
    date?: string | null;
};
type TableCellRevisionAttr = {
    kind: "ins" | "del";
    info: {
        revisionId: number;
    };
} | {
    kind: "merge";
    info: {
        revisionId: number;
    };
    verticalMerge?: "continue" | "rest";
    verticalMergeOriginal?: "continue" | "rest";
};
export declare function isTableRowRevisionAttr(value: unknown): value is TableRowRevisionAttr;
export declare function isTableCellRevisionAttr(value: unknown): value is TableCellRevisionAttr;
/**
 * Find the document range covered by all revision carriers with any of the
 * given ids. Returns null when none are present (already accepted/rejected, or
 * never existed). A replace operation typically passes two ids; standalone
 * text, formatting, paragraph, section, and table revisions pass a single id.
 */
export declare function findAIEditRevisionRange(state: EditorState, revisionIds: number | readonly number[]): {
    from: number;
    to: number;
} | null;
export {};
