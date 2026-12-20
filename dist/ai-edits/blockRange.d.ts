/**
 * Helpers shared by the adapters' AI-edit imperative API methods (React and
 * Vue both resolve block/revision ranges through here, so the behavior can
 * never drift).
 *
 * Framework-neutral so the bounds-checking logic that protects
 * `TextSelection.between` from "endpoint not pointing into a node with
 * inline content" can be unit-tested without spinning up a real PM view.
 */
import type { Node as PMNode } from "prosemirror-model";
import type { FolioAIBlockAnchor, FolioAIEditSnapshot, FolioAITextRangeHandle } from "./types.js";
export type DocPositionRange = {
    from: number;
    to: number;
};
type ResolveFolioAIBlockRangeOptions = {
    blockId: string;
    doc: PMNode;
    snapshot?: FolioAIEditSnapshot | null | undefined;
};
export declare const resolveFolioAIBlockRange: ({ blockId, doc, snapshot, }: ResolveFolioAIBlockRangeOptions) => DocPositionRange | null;
type ResolveFolioAITextRangeOptions = {
    range: FolioAITextRangeHandle;
    doc: PMNode;
    snapshot?: FolioAIEditSnapshot | null | undefined;
};
/** Resolve and validate a stable text-range handle against the live document. */
export declare const resolveFolioAITextRange: ({ range, doc, snapshot, }: ResolveFolioAITextRangeOptions) => DocPositionRange | null;
type ResolvePassageRangeOptions = {
    blockId: string;
    text: string;
    doc: PMNode;
    snapshot?: FolioAIEditSnapshot | null | undefined;
};
/**
 * Resolve a free-text passage inside a block to a `{ from, to }` PM range.
 *
 * First resolves the block the same way {@link resolveFolioAIBlockRange} does
 * (live paraId lookup, then snapshot/seq fallback). Then matches `text` against
 * the block's post-tracked-changes clean text (so the offsets it finds still
 * map back to live PM positions on a doc with pending redlines) and maps the
 * match back through the clean-text `offsets`.
 *
 * Matching normalizes whitespace runs in the needle to `\s+` (typography inserts
 * non-breaking / narrow spaces that the caller's quoted text won't reproduce
 * exactly) and tries case-sensitive first, then case-insensitive; the first
 * match wins. Returns null when the block does not resolve, is not a textblock,
 * the needle is empty, or the text does not occur in the block.
 */
export declare const resolvePassageRange: ({ blockId, text, doc, snapshot, }: ResolvePassageRangeOptions) => DocPositionRange | null;
/**
 * Resolve a `seq-NNNN` fallback id by document position.
 *
 * A sequential id is only minted for a paragraph the source DOCX left
 * without a `w14:paraId`. The live editor's `ParaIdAllocator` fills
 * that gap with a fresh random hex paraId, so a snapshot of the live
 * document keys the block by that hex and never reproduces the
 * server's `seq-NNNN`: the direct anchor lookup misses, and a
 * paraId-based live lookup can't match either (no node carries a
 * `seq-` paraId). The seq number is the block's 1-based position in
 * the non-empty-block walk the server extractor and
 * `createFolioAIEditSnapshot` share.
 *
 * That walk is not the snapshot's `blocks` array: `blocks` also holds
 * the document's blank paragraphs, which the seq sequence does not
 * count. So the position is counted here over the blocks that carry
 * text, which is what the number means.
 */
export declare const resolveSequentialBlockAnchor: (blockId: string, snapshot: FolioAIEditSnapshot) => FolioAIBlockAnchor | undefined;
/**
 * Clamp a `{from, to}` pair so both endpoints fit inside a document of
 * `docSize` (in PM content positions). Block-boundary snapshots and stale
 * range data sometimes produce a `to` one past the last inline position;
 * `view.state.doc.resolve(...)` rejects that with
 * "Position … out of range", and `TextSelection.between` doesn't help — it
 * needs *valid* resolved positions. Clamping before resolution is the cheap
 * defensive step.
 *
 * Order is preserved: if both endpoints exceed `docSize`, the returned
 * `from` may equal `to`, yielding a cursor selection at the doc end.
 */
export declare function clampRangeToDocSize(docSize: number, range: DocPositionRange): DocPositionRange;
export {};
