/**
 * The next free endnote id among `existingIds`, a document's endnotes. Ids are
 * unique per document, so the allocator lives for one call: the result
 * depends only on the document, never on what other documents minted.
 */
export declare const mintEndnoteId: (existingIds: Iterable<number>) => number;
