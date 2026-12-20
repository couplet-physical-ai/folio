/**
 * Single source of truth for folio block ids.
 *
 * Both the in-browser editor snapshot (`createFolioAIEditSnapshot`)
 * and the server-side DOCX extractor (`apps/api/.../docx-blocks.ts`)
 * import {@link deriveBlockId} so a citation written by the server
 * resolves in the editor without a separate mapping table. Any other
 * way of minting an id — `b-${n}`, `${idx}`, hand-rolled prefixes —
 * is by definition unable to produce a {@link FolioBlockId}: the
 * branded type makes the divergence a compile-time error rather
 * than a silent "scrollToBlock retries 20 times and gives up".
 *
 * Three id shapes are allowed:
 * - Word's `w14:paraId` (or any non-empty allocator-generated id),
 *   surfaced verbatim when the source paragraph carries one.
 * - A zero-padded `seq-NNNN` fallback derived from document order,
 *   used when the paragraph has no paraId or the paraId collides
 *   with one already taken in the same derivation pass.
 * - A zero-padded `blank-NNNN` fallback for a paragraph that holds no
 *   text, numbered in its own sequence.
 *
 * The two sequences are separate on purpose. `seq-NNNN` counts the
 * paragraphs that carry text, and that count is the published
 * contract: the server extractor derives the same numbers, and a
 * citation stored against one has to keep naming the same paragraph.
 * Numbering blank paragraphs into the same sequence would renumber
 * every stored citation after the first blank line in a document.
 */
export type FolioBlockId = string & {
    readonly __brand: "folio.blockId";
};
export type DeriveBlockIdInput = {
    /**
     * Source paragraph's `w14:paraId` (or any equivalent stable id),
     * or `null` when the paragraph has none.
     */
    paraId: string | null;
    /** 1-based document order for the paragraph being derived. */
    index: number;
    /**
     * Ids already minted in the same derivation pass. Used to bump
     * the sequential fallback past any collisions (with the source
     * paraId set OR with previous fallbacks).
     */
    taken: ReadonlySet<string>;
};
export declare const deriveBlockId: ({ paraId, index, taken, }: DeriveBlockIdInput) => FolioBlockId;
/**
 * The id for a paragraph that holds no text, when it carries no
 * paraId to be named by. Numbered in its own sequence so the
 * published `seq-NNNN` positions stay where they are.
 */
export declare const deriveBlankBlockId: ({ paraId, index, taken, }: DeriveBlockIdInput) => FolioBlockId;
export declare const isSequentialFolioBlockId: (id: string) => boolean;
export declare const isBlankFolioBlockId: (id: string) => boolean;
/**
 * Extract the paraId an id was derived from, if any. Returns `null`
 * for sequential fallbacks. Accepts plain `string` so consumers that
 * have a raw id (snapshot anchors, operation blockIds) can call it
 * without an upfront brand check.
 */
export declare const getFolioParaIdFromBlockId: (id: string) => string | null;
/**
 * The id a block recorded earlier answers to in the document as parsed now.
 *
 * A paragraph id above the 31-bit bound the schema sets is brought into range
 * on parse, so an id recorded from such a paragraph before that no longer
 * names it. The mapping is a pure function of the id alone, so the recorded id
 * resolves to the current one with no document in hand. Sequential and blank
 * ids carry no paragraph id, and an id the parser would not have mapped is
 * returned as it is.
 */
export declare const currentFolioBlockId: (id: string) => string;
/**
 * The 1-based document position encoded in a sequential fallback id
 * (`seq-0011` -> 11), or `null` for paraId-backed ids. The number is
 * the block's position in the same non-empty-block walk both the
 * server DOCX extractor and `createFolioAIEditSnapshot` use, so it
 * indexes a snapshot's ordered `blocks` array directly.
 */
export declare const getSequentialFolioBlockIdIndex: (id: string) => number | null;
/**
 * Runtime refinement for ids coming back from the DB / API. Accepts
 * the same two shapes {@link deriveBlockId} produces and nothing
 * else — so legacy `b-NNNN` rows stop counting as valid here.
 */
export declare const isFolioBlockId: (value: unknown) => value is FolioBlockId;
