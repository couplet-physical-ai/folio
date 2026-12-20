/**
 * A paragraph whose mark goes, right before a table.
 *
 * With its mark gone a paragraph runs on into what follows it. When that is a
 * table, its words run on into the table's first cell: they lead that cell's
 * first paragraph, which is the paragraph left, with its identity and
 * properties. What the removed paragraph's style lent its runs is re-read in
 * that paragraph's style, as in any join.
 *
 * A paragraph with nothing left to carry is simply removed by the resolvers;
 * one that ends a section keeps its place, as does one before a table whose
 * first row or cell may not stay. Rejecting every change gives the document
 * before back, so a deleted row stays for it. A table that resolving every
 * change removes never stood in the way: the paragraph runs on into what follows
 * that table.
 */
import { type Node as PMNode } from "prosemirror-model";
import { StepMap, type Transform } from "prosemirror-transform";
import { type ParagraphPropertySourceTransfer } from "../docx/paragraphPropertySource.js";
import { type RunStyleResolver } from "./runStyleFormatting.js";
type ResolutionMode = "accept" | "reject";
/**
 * Whether the cell a paragraph's words would run into is itself pending: its
 * row or the cell (through nested tables' first cells) is inserted, deleted
 * or merged, so resolving may not keep it. A deletion is not pending for a
 * rejection of every change. Pending rows or cells elsewhere in the table leave
 * that cell where it is.
 */
export declare const runInCellPending: (table: PMNode, everyChange?: ResolutionMode) => boolean;
type TableResolutionOptions = {
    mode: ResolutionMode;
    deletedRows?: ReadonlySet<number>;
};
/** Whether resolving every change in `mode` removes the whole table. */
export declare const tableGoes: (table: PMNode, { mode, deletedRows }: TableResolutionOptions) => boolean;
type RunParagraphIntoTableOptions = {
    tr: Transform;
    paragraphPos: number;
    styleResolver: RunStyleResolver | null;
    /**
     * Set when every change of the story resolves this way, not only some: what
     * it removes does not count as words left, and a rejection takes a deleted
     * row as staying.
     */
    everyChange?: ResolutionMode | undefined;
};
/**
 * Run the paragraph at `paragraphPos` on into the table right after it.
 * Returns where the paragraph that took its words now starts and the
 * paragraph-property source it hands over, or null when it did not run in and
 * the caller keeps its own handling.
 */
export declare const runParagraphIntoTable: ({ tr, paragraphPos, styleResolver, everyChange, }: RunParagraphIntoTableOptions) => {
    position: number;
    map: StepMap;
    transfer: ParagraphPropertySourceTransfer;
} | null;
/** A paragraph mark that is a pending deletion, or a relocation's source. */
export declare const isDeletedPPrMark: (value: unknown) => boolean;
/**
 * A paragraph mark accepting removes: a deleted one, or an added one another
 * author deleted after (`deletion`), as docx-core's `markGoes` reads it.
 */
export declare const markGoesWhenAccepted: (value: unknown) => boolean;
/**
 * Whether resolving every change in `mode` runs `paragraph` on into `next`:
 * its mark goes and `next` is a table.
 */
type RunsIntoFollowingTableOptions = {
    parent: PMNode;
    index: number;
    mode: ResolutionMode;
};
/**
 * Whether resolving every change in `mode` leaves nothing of this paragraph:
 * its mark goes, and so does everything in it, the references of comments it
 * takes all the marked content of included. This is the one reading of a
 * block removed whole that pending joins, gaps and deletions share.
 */
export declare const paragraphGoes: (paragraph: PMNode, mode: ResolutionMode) => boolean;
/**
 * Whether what stands right after a paragraph whose mark goes is itself removed
 * by this resolution, so the paragraph runs on into what stands after that, as
 * it would had the removed block never been there: a table it removes, or
 * paragraphs it removes whole with a table after them. Accepting the marks one
 * at a time joins the paragraph into those and runs the result into the table,
 * so accepting them all does too. (Paragraphs join among themselves without
 * help.)
 */
export declare const paragraphBeforeRemovedBlock: ({ parent, index, mode, }: RunsIntoFollowingTableOptions) => boolean;
export declare const runsIntoFollowingTable: ({ parent, index, mode, }: RunsIntoFollowingTableOptions) => boolean;
/**
 * Before every change in a story is resolved: run each paragraph whose mark
 * goes and that sits right before a table on into that table. Returns each
 * paragraph that took words (its position after the step count given) and
 * the paragraph-property sources handed over.
 */
export declare const runParagraphsIntoTables: (tr: Transform, mode: ResolutionMode, styleResolver: RunStyleResolver | null) => {
    targets: {
        position: number;
        step: number;
    }[];
    maps: StepMap[];
    transfers: ParagraphPropertySourceTransfer[];
};
export {};
