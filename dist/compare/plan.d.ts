/**
 * Turn two block snapshots of one story into the change list a caller reads
 * and the {@link FolioAIEditOperation}s that reproduce the target when every
 * generated tracked change is accepted.
 *
 * Pure: no parsing, no serialization, no clock. Every alignment runs through
 * {@link alignFolioContentStructure}, shared with representation-neutral comparison.
 *
 * ## Aligning by container, not by block
 *
 * A single alignment over every paragraph in the story cannot see structure.
 * It pairs on text and document order, so it will put a paragraph inside a
 * table cell opposite one outside it, or a cell of one row opposite a cell of
 * the next — and rewriting either pair in place leaves the target's text in
 * the wrong container. A whole row that was added or removed likewise arrives
 * as a scatter of unmatched paragraphs, which no block operation can turn back
 * into a row: a block insertion anchored in a table lands beside the table,
 * never as a new row in it.
 *
 * So the story is aligned in three nested passes, each over things that can
 * actually stand in for one another:
 *
 * 1. **Segments.** Maximal runs of body text and of one table each, so a table
 *    is only ever compared against a table.
 * 2. **Rows**, within a paired table segment, so a whole-row change stays whole
 *    and becomes `insertTableRow` / `deleteTableRow`.
 * 3. **Cells**, within a paired row, matched by physical cell index.
 *
 * ## Move detection
 *
 * Move, split/merge, and formatting classification come from the same neutral
 * comparison core used by non-DOCX callers. The operations remain specific to
 * the tracked-change format, but the meaning of the comparison does not fork.
 */
import type { FolioDocumentStoryHandle } from "../ai-edits/headless.js";
import type { TableGeometryPairing } from "../ai-edits/table-geometry.js";
import type { FolioAIEditOperation, FolioAIEditSnapshot } from "../ai-edits/types.js";
import { type FolioContentComparisonWorkSession } from "./content.js";
import type { CompareChange } from "./types.js";
import type { CompareVerificationFailure } from "./verification.js";
/**
 * A table the target document already holds, which the operation naming it
 * should place verbatim instead of rebuilding from its cell texts.
 *
 * The plan is pure and sees only block snapshots, so it names the table by the
 * index the snapshot numbers tables with; the caller, which has both
 * documents, resolves the index to the node.
 */
export type CompareTableTemplateRequest = {
    /** The `insertTable` or `insertTableRow` operation this table belongs to. */
    operationId: string;
    /** Index of the table in the TARGET story. */
    targetTableIndex: number;
    /** Set for a row insertion: which of that table's rows to place. */
    targetRowIndex?: number;
};
export type CompareStoryPlan = {
    changes: CompareChange[];
    operations: FolioAIEditOperation[];
    /** Differences the operation grammar cannot safely project. */
    verificationFailures: CompareVerificationFailure[];
    /**
     * Where an operation's table comes from. Kept beside the operations rather
     * than inside them because a table node is not JSON, and the serialized
     * operation contract describes a table by its cell texts.
     */
    tableTemplates: CompareTableTemplateRequest[];
    /**
     * Base cells the alignment put opposite a target cell. Their tables, rows
     * and cells are the ones whose `w:tblPr` / `w:trPr` / `w:tcPr` the caller
     * matches: a table that stayed in place while its widths, shading or header
     * row changed moves no block, so no operation carries the difference.
     */
    tableGeometryPairings: TableGeometryPairing[];
};
export type PlanStoryCompareOptions = {
    story: FolioDocumentStoryHandle;
    baseSnapshot: FolioAIEditSnapshot;
    targetSnapshot: FolioAIEditSnapshot;
    /** Cap on generated operations; the caller turns `null` into its own error. */
    maxOperations: number;
    /** Avoid structural fallback when copying the target table would lose package-bound content. */
    wholeTableReplacement?: "allow" | "avoid";
    /** Shared comparison budget across every story in one package. */
    workSession?: FolioContentComparisonWorkSession;
};
export declare const planStoryCompare: ({ story, baseSnapshot, targetSnapshot, maxOperations, wholeTableReplacement, workSession, }: PlanStoryCompareOptions) => CompareStoryPlan | null;
