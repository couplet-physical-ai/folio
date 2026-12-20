import type { BlockContent, DocumentBody, Endnote, Footnote, HeaderFooter, Paragraph, ParagraphContent, Run, Table, TableRow } from "../types/document.js";
export type DocxParagraphSurfaces = {
    documentBody: DocumentBody;
    headers?: Map<string, HeaderFooter> | undefined;
    footers?: Map<string, HeaderFooter> | undefined;
    footnotes?: readonly Footnote[] | undefined;
    endnotes?: readonly Endnote[] | undefined;
};
/**
 * A rewrite of one array a record owns: it returns its input when nothing
 * changes, so a copy-on-write caller keeps every untouched record as is.
 */
export type InlineContentRewrite = <Item extends ParagraphContent>(content: Item[]) => Item[];
/**
 * The record with `rewrite` applied to each inline-content array it owns, or
 * the record itself when it owns none or the rewrite changed nothing.
 *
 * This is the one list of wrappers that are transparent to a range marker
 * (`w:hyperlink`, `w:fldSimple`, `w:sdt`, `w:ins`, `w:del`, `w:moveFrom`,
 * `w:moveTo`, `w:dir`, `w:bdo`, `w:smartTag`, `w:customXml`). The slot visitor
 * below descends through it as well, so a copy-on-write normaliser and a
 * visitor cannot reach different marker positions.
 *
 * A complex field's runs are not inline content: `fieldCode` and
 * `fieldResult` hold runs only, and a run is not a marker position.
 */
export declare const withInlineContentRewritten: <Item extends ParagraphContent>(item: Item, rewrite: InlineContentRewrite) => Item;
/**
 * The record with `rewrite` applied to each run it owns directly (itself, or
 * a complex field's code and result runs), or the record itself when it owns
 * none or the rewrite changed nothing.
 */
export declare const withDirectRunsRewritten: <Item extends ParagraphContent>(item: Item, rewrite: (run: Run) => Run) => Item;
/**
 * The run with `rewrite` applied to the blocks of each text box it holds
 * (`w:txbxContent` hangs off a shape inside a run), or the run itself when
 * it holds none or the rewrite changed nothing.
 */
export declare const withRunTextBoxBlocksRewritten: (run: Run, rewrite: (blocks: BlockContent[]) => BlockContent[]) => Run;
/** Visit every run directly owned by a paragraph's inline-content tree. */
export declare const visitParagraphRuns: (paragraph: Paragraph, visit: (run: Run) => void) => void;
/**
 * One position in an inline-content array: the array itself, the index, and
 * what sits there. A normaliser that drops or rewrites a marker needs the
 * array and the index, not only the value.
 */
export type InlineContentSlot = {
    content: ParagraphContent[];
    index: number;
    item: ParagraphContent;
};
/**
 * Visit every inline-content position a paragraph owns, in document order,
 * descending through every wrapper that is transparent to a range marker
 * (see `withInlineContentRewritten`).
 *
 * The model validator walks the whole inline tree; a normaliser that walks
 * only `paragraph.content` sees a different document from the one the
 * validator judges, and a marker inside `w:ins`, `w:hyperlink`, `w:sdt`,
 * `w:bdo` or `w:dir` then reaches the validator unnormalised. Both sides read
 * the tree through this one traversal so they cannot disagree again.
 */
export declare const visitInlineContentSlots: (paragraph: Paragraph, visit: (slot: InlineContentSlot) => void) => void;
export declare const visitInlineContentSlotsInContent: (content: ParagraphContent[], visit: (slot: InlineContentSlot) => void) => void;
/**
 * Visit the blocks of each text box a visited slot holds directly: a wrapper's
 * own slots report theirs. A text box is a story of its own, so a walk that
 * pairs markers per story descends here rather than through the slots.
 */
export declare const visitSlotTextBoxes: ({ item }: InlineContentSlot, visitBlocks: (blocks: BlockContent[]) => void) => void;
/** What the walk does below a record it has just visited. */
export declare const BLOCK_TREE_DESCENT: {
    readonly descend: "descend";
    readonly prune: "prune";
};
export type BlockTreeDescent = (typeof BLOCK_TREE_DESCENT)[keyof typeof BLOCK_TREE_DESCENT];
/**
 * Every record a block tree owns in document order: a paragraph, table, and
 * table row. These are the records that carry authored state by identity.
 *
 * A block container is not always reached through a block. `w:txbxContent`
 * hangs off a shape inside a run, so a walk that recurses on block children
 * alone enters the body, a cell and an `w:sdt` and never enters a text box:
 * every record inside one is then invisible to whatever the walk is deciding.
 */
export declare const visitBlockTreeRecords: (blocks: readonly BlockContent[], visit: (record: Paragraph | Table | TableRow) => BlockTreeDescent) => void;
export declare const visitDocxParagraphs: (surfaces: DocxParagraphSurfaces, visit: (paragraph: Paragraph) => void) => void;
export type DocxContentSlot = {
    type: "block";
    content: BlockContent[];
    index: number;
    item: BlockContent;
} | ({
    type: "inline";
} & InlineContentSlot);
export declare const visitDocxContentSlots: (surfaces: DocxParagraphSurfaces, visit: (slot: DocxContentSlot) => void) => void;
