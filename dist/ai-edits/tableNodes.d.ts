import type { Node as PMNode, Schema } from "prosemirror-model";
import type { TableStructureRevision } from "./table-template.js";
import type { FolioAISignatureParty } from "./types.js";
type BuildTableNodeOptions = {
    schema: Schema;
    rows: readonly (readonly string[])[];
    /** Present in tracked mode: every row is stamped as an insertion. */
    revision?: TableStructureRevision;
};
/**
 * A plain table from a grid of cell texts, `null` when the schema has no
 * tables. In tracked mode every row carries `trIns` and every run inside it
 * carries `w:ins`, which is how the format says "this table is new": there is
 * no whole-table insertion element, only rows that were inserted, and a
 * consumer that reads only run-level revisions keeps the text of a rejected
 * insertion when the row marker stands alone.
 */
export declare const buildTableNode: ({ schema, rows, revision, }: BuildTableNodeOptions) => PMNode | null;
type BuildSignatureTableNodeOptions = {
    schema: Schema;
    parties: readonly FolioAISignatureParty[];
};
/**
 * Build a borderless PM table with the paragraphs of docx-core's
 * `signatureCellLines`: one row, one cell per party, so the editor's
 * signature table matches a compiled legal-source signature block.
 *
 * Returns `null` when the editor schema is missing one of the
 * required node types — callers should surface the op as a skip
 * rather than crashing.
 */
export declare const buildSignatureTableNode: ({ schema, parties, }: BuildSignatureTableNodeOptions) => PMNode | null;
export {};
