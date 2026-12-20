import type { Command } from "prosemirror-state";
/**
 * Delete what the caret reaches past the inline anchors beside it.
 *
 * Left to the browser, the key removes the anchor's element, and the next DOM
 * read loses the node: a bookmark or comment range, with the other half of its
 * pair, while the text stays. Suggesting mode tracks the key before it gets here.
 */
export declare const deleteBesideInlineAnchor: (join: Command, direction: "backward" | "forward") => Command;
