import type { EditorState } from "prosemirror-state";
import { type PropertyRevisionCarrier } from "../revisionCarriers.js";
/**
 * One tracked change surfaced by {@link extractTrackedChanges}. Each entry
 * groups all sites of one revision into a single row that the sidebar
 * renders as one card.
 *
 * @public
 */
export type TrackedChangeEntry = {
    /**
     * Revision shape. Inline shapes (`insertion`, `deletion`, `replacement`)
     * wrap text runs; the rest are structural revisions on node attrs.
     *
     * - `insertion` — text was added (`<w:ins>`).
     * - `deletion` — text was struck through but not removed (`<w:del>`).
     * - `replacement` — a deletion + insertion by the same author at the
     *   same position+time; sidebar shows one combined card. `deletedText`
     *   and `insertionRevisionId` are set on this variant.
     * - `paragraphMarkInsertion` / `paragraphMarkDeletion` — Enter /
     *   Backspace produced a tracked paragraph break (`<w:pPr><w:rPr><w:ins/>` /
     *   `<w:del/>`).
     * - `customXmlInserted` / `customXmlDeleted` — a block custom XML
     *   element's own tags were inserted / deleted
     *   (`<w:customXmlInsRangeStart>` / `<w:customXmlDelRangeStart>` around it).
     *   Hidden behind an inline card of the same author and date, which then
     *   carries its id, as a paragraph-mark card is.
     * - `rowInserted` / `rowDeleted` — table row authored / removed
     *   (`<w:trPr><w:ins/>` / `<w:del/>`).
     * - `cellInserted` / `cellDeleted` / `cellMerged` — per-cell structural
     *   revisions (`<w:cellIns>` / `<w:cellDel>` / `<w:cellMerge>`).
     * - {@link PropertyRevisionCarrier} — a tracked property revision carried on
     *   a node's attrs (`<w:pPrChange>`, `<w:sectPrChange>`, `<w:tblPrChange>`,
     *   `<w:tblPrExChange>`, `<w:trPrChange>`, `<w:tcPrChange>`). The set comes
     *   from the site table, not from a list kept here.
     */
    type: "insertion" | "deletion" | "replacement" | "runPropertiesChanged" | "paragraphMarkInsertion" | "paragraphMarkDeletion" | "customXmlInserted" | "customXmlDeleted" | "rowInserted" | "rowDeleted" | "cellInserted" | "cellDeleted" | "cellMerged" | "tableInserted" | "tableDeleted" | PropertyRevisionCarrier;
    /**
     * Affected text. For inline types this is the run's text; for
     * structural types it's the surrounding paragraph / cell content
     * (truncated by the sidebar before display).
     */
    text: string;
    /**
     * Only set when `type === 'replacement'` — the text the user removed.
     * The inserted text lives in {@link TrackedChangeEntry.text}.
     */
    deletedText?: string | undefined;
    /** Author that minted the revision (`w:author`). */
    author: string;
    /** ISO timestamp the revision was minted (`w:date`). May be undefined for legacy imports. */
    date?: string | undefined;
    /**
     * Document position where the revision starts. For inline types this
     * is the start of the marked text run; for structural types it's the
     * containing paragraph / row / cell / table node's start position.
     */
    from: number;
    /**
     * Document position where the revision ends. For inline coalesced
     * runs that span multiple paragraphs, this is the END position of the
     * LAST run in the group; the intervening structural positions are not
     * preserved.
     */
    to: number;
    /** The `w:id` of the revision. */
    revisionId: number;
    /**
     * Only set when `type === 'replacement'` — the insertion half carries
     * a DIFFERENT `w:id` from the deletion (sharing would trip the OOXML
     * move-pair serializer).
     */
    insertionRevisionId?: number | undefined;
    /**
     * Extra `w:id`s that map to the same logical revision as this card.
     * Populated when the extractor coalesces a burst of distinct ids by
     * (author, date) — e.g. a foreign document where the source editor
     * minted a fresh id per atomic edit.
     */
    coalescedRevisionIds?: number[] | undefined;
};
/**
 * Output of {@link extractTrackedChanges}.
 *
 * @public
 */
export type TrackedChangesResult = {
    /** Tracked-change entries, sorted by document position, with adjacent same-revision entries merged. */
    entries: TrackedChangeEntry[];
    /**
     * Map of `commentId -> revisionId` for comments whose range overlaps a tracked-change mark.
     * Consumers (DocxEditor's threading effect) use this to thread comments under their tracked change.
     */
    commentToRevision: Map<number, number>;
};
/**
 * Walk the PM doc and extract every tracked change as a flat list of
 * `TrackedChangeEntry` plus a comment→revision overlap map. Adjacent
 * inline marks coalesce by `(type, revisionId, author, date)`; a
 * deletion immediately followed by the same author's insertion
 * collapses into a single `replacement` entry; paragraph-mark
 * cards (`paragraphMarkInsertion` / `paragraphMarkDeletion`) are
 * hidden when an inline entry already covers their revision triple
 * (one Accept clears every site of one conceptual change).
 *
 * Pure and deterministic. Returns `EMPTY_RESULT` on null state.
 *
 * @public
 */
export declare function extractTrackedChanges(state: EditorState | null): TrackedChangesResult;
