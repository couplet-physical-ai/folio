import { type OpStory } from "@stll/docx-core/ops";
import type { BlockContent, Document } from "../types/document.js";
/**
 * What makes a story one the session cannot hold:
 *
 * - `comments`: the comments and their anchors are not a valid set, as
 *   `commentDocumentIssue` judges them;
 * - `emptyStory`: a story holds no block;
 * - `content`: a block or inline item no document operation writes, such as
 *   unstructured field characters or text holding a tab or a line feed. The
 *   reader keeps loose field markup as preserved XML, so only a document
 *   built by hand holds one.
 */
export type CanonicalSeedIssue = {
    kind: "comments" | "emptyStory" | "content";
    message: string;
};
/**
 * Why the session cannot hold these stories of `document`, or `null`: the
 * first block it cannot hold, else the first paragraph whose content it
 * cannot hold, in each story in turn.
 */
export declare const unsupportedSeedReason: (document: Document, stories?: OpStory[]) => CanonicalSeedIssue | null;
/** The blocks of a story an edit replaced, and the ones it put in their place. */
export declare const changedWindow: (before: readonly BlockContent[], after: readonly BlockContent[]) => {
    removed: readonly BlockContent[];
    added: readonly BlockContent[];
};
type UnsupportedEditOptions = {
    /** A document the session holds: one {@link unsupportedSeedReason} accepts. */
    previous: Document;
    document: Document;
    /** Every story whose blocks differ from `previous`'s. */
    stories: readonly OpStory[];
};
/**
 * {@link unsupportedSeedReason} of an edit's result, judging only what the
 * edit changed. Every block the edit left was judged with `previous`, which
 * holds none the session cannot hold, so only the blocks between a story's
 * kept prefix and suffix are judged. The comment verdict reads only the
 * comments and the order, kind and id of their anchors: while the comments
 * and the stories are the ones `previous` had and each story's replaced
 * blocks carried the anchors its new blocks carry, it stays as it was.
 */
export declare const unsupportedEditReason: ({ previous, document, stories, }: UnsupportedEditOptions) => CanonicalSeedIssue | null;
/**
 * The same verdict from one walk of every story, judging nothing once: the
 * reference the block judgments above must equal.
 */
export declare const unsupportedSeedReasonWholeDocument: (document: Document, stories?: OpStory[]) => CanonicalSeedIssue | null;
export {};
