/**
 * Which comment threads an edit has left with nothing to anchor to.
 *
 * Word removes a comment together with the content it is anchored to. The
 * `w:commentReference` run is part of that content (ECMA-376 Part 1
 * §17.13.4.5), so rejecting the insertion that holds it, accepting the
 * deletion of it or deleting it outright takes the reference, and a
 * `comments.xml` definition (§17.13.4.2) that nothing references anymore has
 * no place in the document to be shown. The editor already drops the orphan
 * reference and the marks go with their text; the definition has to follow,
 * or the reviewer lists a thread about nothing and the save writes it back.
 *
 * Only a comment whose anchor an edit removed is lost. A definition the
 * source package already left unanchored is kept as it was: a reply in a
 * file without `commentsExtended.xml` looks exactly like one, and writing
 * back what the edit never touched is the conservative choice. Measuring
 * "had an anchor" and "has one now" with the same reading of each story
 * also keeps anchors folio does not project (captured markup) out of it.
 */
import type { Node as PMNode } from "prosemirror-model";
import type { BlockContent, Comment } from "../types/document.js";
/**
 * Comment ids whose own anchor one editor node is: a reference, range anchor
 * or range boundary. Comment marks covering the node are not counted.
 */
export declare const ownCommentAnchorIds: (node: PMNode) => readonly number[];
/** Comment ids anchored by one editor node, regardless of anchor representation. */
export declare const commentAnchorIdsForNode: (node: PMNode) => readonly number[];
/** Whether an inline node only locates a comment rather than being covered content. */
export declare const isCommentAnchorCarrier: (node: PMNode) => boolean;
/**
 * Ids of the comments an editor document anchors: by mark, reference or point anchor.
 * `beforePendingDeletions` supplies markers displaced by a deletion mark at the
 * same position; those markers remain anchored until that deletion is accepted.
 */
export declare const anchoredCommentIdsInProseDoc: (doc: PMNode, beforePendingDeletions?: PMNode) => Set<number>;
/** Ids whose mark covers content rather than a zero-width anchor carrier. */
export declare const coveredCommentIdsInProseDoc: (doc: PMNode) => Set<number>;
/** Ids of the comments a model story's blocks hold any marker of. */
export declare const anchoredCommentIdsInBlocks: (blocks: readonly BlockContent[]) => Set<number>;
/**
 * `comments` without the threads whose root lost its anchor: the root, and
 * every reply that threads under it. A reply's own markers repeat its root's
 * range, so a reply is judged by its root, never on its own.
 */
export declare const withoutLostCommentThreads: (comments: readonly Comment[], { anchoredBefore, anchoredNow, }: {
    anchoredBefore: ReadonlySet<number>;
    anchoredNow: ReadonlySet<number>;
}) => Comment[];
