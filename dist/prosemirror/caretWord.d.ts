import type { Node as PMNode } from "prosemirror-model";
import { type EditorState } from "prosemirror-state";
/** A document range: `from` inclusive, `to` exclusive. */
export type CaretWord = {
    readonly from: number;
    readonly to: number;
};
/**
 * The word a run format picked at a collapsed caret applies to, or null when
 * the caret is not strictly inside a word. Inside means a word character on
 * both sides of the caret; at a word's edge a format is for the text typed
 * next instead.
 */
export declare const caretWordAt: (state: EditorState) => CaretWord | null;
/** The word a caret at document position `position` is strictly inside, or null. */
export declare const caretWordAround: (doc: PMNode, position: number) => CaretWord | null;
