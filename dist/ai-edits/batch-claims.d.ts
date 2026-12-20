/**
 * Which operations of one batch may not share their targets.
 *
 * A batch resolves every operation against the document as it was read and
 * applies them from the end of the document backwards, so an operation never
 * moves the positions an earlier-placed one resolved to. That holds only while
 * the operations' targets are disjoint. Two operations on the same stretch of
 * text, or an operation inside a paragraph another one deletes, rewrites,
 * splits or merges away, are applied against coordinates the first one has
 * already invalidated — and the second then edits whatever now sits there,
 * which can be a paragraph neither operation named.
 *
 * Each operation therefore states what it claims before anything is applied,
 * and the later of two operations whose claims conflict is refused
 * (`overlappingOperation`). The caller re-reads the document after the batch
 * and sends the refused operation again against the result. What remains
 * applies exactly as the same operations applied one at a time, from the end
 * of the document backwards, would.
 *
 * Positions are the ones the batch resolved against. A block is keyed by the
 * position before its node.
 */
/** Equal snapshot coordinates execute in reverse input order. */
export declare const compareBatchTieOrder: (leftIndex: number, rightIndex: number) => number;
type PositionRange = {
    from: number;
    to: number;
};
/** A table cell's range and the grid columns it spans, `left` to `right`. */
export type SpannedCell = PositionRange & {
    left: number;
    right: number;
};
/** A paragraph before a deleted one that ends its container; see `paragraphsBefore`. */
type ParagraphBefore = {
    block: number;
    /** Its break is not already pending deletion. */
    keepsBreak: boolean;
};
/** The text an operation rewrites (`text`), only marks (`annotation`), or breaks (`split`). */
type InlineClaim = {
    type: "text" | "annotation" | "split";
    block: number;
    from: number;
    to: number;
};
export type BatchClaim = InlineClaim
/** Every character of the block: `replaceBlock` changing its text. */
 | {
    type: "rewriteBlock";
    block: number;
}
/** The block's paragraph properties, and nothing of its text. */
 | {
    type: "paragraphProperties";
    block: number;
} | {
    type: "deleteBlock";
    block: number;
    /** Where the node ends. */
    end: number;
    /**
     * The paragraph survives, emptied: it ends its container. A block the
     * batch inserts at `end` lands first (the batch runs backwards), so the
     * paragraph no longer ends anything when the deletion runs and goes as
     * any other does — see `followedByInsertion`.
     */
    keepsParagraph: boolean;
    /** The paragraph ends its container, before anything the batch adds. */
    endsContainer: boolean;
    /**
     * Tracked, the paragraphs before one that ends its container, nearest
     * first, up to the container's start or a block that is not one. The
     * nearest the batch keeps, when its break stays, is the one whose break
     * the deletion retires: accepting runs it into this paragraph with its
     * own properties, as applied directly this one goes. Empty applied
     * directly, and for a paragraph that ends nothing.
     */
    paragraphsBefore: readonly ParagraphBefore[];
}
/**
 * Joins `block` with the block starting at `next`, where `block` ends.
 * Applied directly the two nodes become one while the batch is still
 * applying (`joinsNow`); tracked, only `block`'s paragraph mark is marked
 * deleted and both paragraphs stay as they are until the change is accepted.
 */
 | {
    type: "merge";
    block: number;
    next: number;
    joinsNow: boolean;
    /**
     * The merge sets the merged paragraph's properties
     * (`mergedParagraphProperties`). Which paragraph takes them depends on
     * the break: `block` when the join lands now (applied directly, or a
     * pending inserted break retracted), `next`, whose mark survives
     * acceptance, when the break stays pending. Either paragraph's other
     * property edits therefore conflict with it, in both modes.
     */
    setsProperties: boolean;
}
/** A new block between two others, at `at`. */
 | {
    type: "insertion";
    at: number;
}
/**
 * A table, a row or a column's cells, removed. A removed row or column
 * leaves the table to the other structural operations of the batch; a
 * removed table leaves nothing to them. A removed column also names the
 * wider cells it runs through (`spanned`, by grid columns), which go once
 * the batch removes every column they span.
 */
 | {
    type: "tableRemoval";
    table: number;
    wholeTable: boolean;
    axis: "row" | "column" | "table";
    ranges: readonly PositionRange[];
    column?: {
        index: number;
        spanned: readonly SpannedCell[];
    };
}
/**
 * Any other change to a table's grid: rows or columns added, cells merged or
 * split. A merge also names the blank cells it folds into its first one
 * (`folded`, empty for every other change). Tracked, a merge folds only
 * blank cells, since the record moves no content; applied directly, it
 * moves whatever they hold. Another operation of the batch writing into one
 * would let the merge apply in one mode and not the other, so nothing else
 * may claim them.
 */
 | {
    type: "tableStructure";
    table: number;
    axis: "row" | "column" | "cell";
    folded: readonly PositionRange[];
} | {
    type: "unclaimed";
};
/**
 * The claims of the operations a batch has accepted so far, indexed so a
 * batch of thousands of operations checks each one against its neighbours
 * rather than against every other operation.
 */
export declare class BatchClaims {
    private readonly blocks;
    private readonly insertions;
    private readonly joins;
    private readonly removals;
    /** Accepted merges' folded cells; see the `tableStructure` claim. */
    private readonly folds;
    private readonly tables;
    private readonly rowInsertions;
    private readonly columnInsertions;
    /** Accepted deletions that keep their paragraph, by where the paragraph starts and ends. */
    private readonly keptParagraphs;
    /**
     * Whether a tracked deletion of a paragraph that ends its container retires
     * the break of the paragraph before, given the claims accepted so far: the
     * nearest paragraph before it the batch does not delete keeps its break,
     * and no merge of the batch deletes that break first.
     */
    private retiresBreakBefore;
    /** `role` with what it takes from the batch's other claims settled. */
    private settled;
    /** `claim`'s roles, given the insertions accepted so far. */
    private rolesOf;
    /**
     * The operation an insertion at `at` conflicts with through a deletion it
     * would stop keeping its paragraph: one the deleted paragraph then no
     * longer allows.
     */
    private conflictOfFollowing;
    /**
     * The id of an accepted operation `claim` conflicts with, or `null` when it
     * conflicts with none.
     */
    conflictOf(claim: BatchClaim): string | null;
    /** The accepted merge whose folded cells hold `position`. */
    private foldAt;
    /**
     * An accepted operation that claims anything inside `ranges`, the blank
     * cells a merge folds: the cell's own paragraph, or a paragraph inserted
     * in the cell, which lands in it.
     */
    private claimedInside;
    add(operationId: string, claim: BatchClaim): void;
}
export {};
