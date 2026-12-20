/**
 * Removing a hyperlink takes the link and its Hyperlink character style off
 * the text, as the Remove Hyperlink command does; other run formatting stays.
 *
 * A link is a wrapper around its runs, not a run property, so no property
 * revision can record its removal. With suggestions on, the linked text is
 * struck through and the same text follows it as an insertion, without the
 * link. Both carry a run-property change whose previous formatting is the
 * Hyperlink style: the struck text no longer states the style, the inserted
 * text never did. Rejecting brings the link back as it was; accepting leaves
 * the plain text an untracked removal leaves.
 */
import type { Node as PMNode } from "prosemirror-model";
import type { EditorState, Transaction } from "prosemirror-state";
type HyperlinkRemovalRangeOptions = {
    doc: PMNode;
    from: number;
    to: number;
};
/**
 * The removal range widened to the edges of every linked inline element an
 * endpoint falls inside. Such an element, a field result a link holds whole
 * (a contents entry's page number), carries the link as one mark: the link
 * leaves all of it or none of it, as Remove Hyperlink takes the whole link.
 */
export declare const widenHyperlinkRemovalRange: ({ doc, from, to, }: HyperlinkRemovalRangeOptions) => {
    from: number;
    to: number;
};
/**
 * Remove the hyperlinks from [`from`, `to`) of `tr.doc`: directly, or, with
 * suggestions on, as a tracked replacement of the linked text by plain text.
 */
export declare const removeHyperlinkInRange: (state: EditorState, tr: Transaction, requestedFrom: number, requestedTo: number) => Transaction;
export {};
