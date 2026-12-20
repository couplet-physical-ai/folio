/**
 * How a painted run advertises which comments it sits inside.
 *
 * Comment ranges overlap: a run covered by two `w:commentRangeStart` /
 * `w:commentRangeEnd` pairs belongs to both, and hover styling, the active
 * highlight and the sidebar anchor all have to see both memberships.
 *
 * `data-comment-id` carries the first id, which is what every existing reader
 * scrolls to and what keeps a single-range run's DOM exactly as the painter
 * emitted it before. `data-comment-ids` carries the whole membership and is
 * written only when there is more than one id. Readers ask through the
 * helpers here instead of reading either attribute, so the two spellings
 * cannot come to answer differently.
 */
/** The painted anchors inside a container, whichever comment they belong to. */
export declare const COMMENT_ANCHOR_SELECTOR: "[data-comment-id]";
/** What a painter, a reader and their test fakes all offer. */
type CommentAnchor = {
    dataset: Record<string, string | undefined>;
};
/** Record the comments a painted run sits inside. */
export declare const writeCommentAnchorIds: (element: CommentAnchor, commentIds: readonly number[]) => void;
/** Every comment id a painted anchor sits inside, first id first. */
export declare const commentAnchorIds: (element: CommentAnchor) => readonly string[];
/**
 * Selector for every painted anchor inside one comment, optionally scoped.
 *
 * `comment.id` is typed as a number, but a controlled `comments` prop supplied
 * by the host app is not runtime-checked, so the value is escaped before it is
 * spliced into the selector.
 */
export declare const commentAnchorSelector: (id: string | number, scope?: string) => string;
/** First painted anchor per comment id, in one pass over `container`. */
export declare const indexCommentAnchors: (container: ParentNode) => Map<string, HTMLElement>;
export {};
