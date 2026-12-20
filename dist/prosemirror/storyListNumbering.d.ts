/**
 * Numbering for one story (a header, footer or note) edited in its own editor.
 *
 * Each story editor defines the lists it starts against the package's
 * definitions and its own paragraphs; it cannot see the lists another story
 * started. Two stories can therefore pick the same new `w:numId` for
 * different lists. When a story is written back after another one already
 * defined an id it picked, its paragraphs move to fresh ids first, so each
 * list keeps its own definition.
 */
import type { Node as PMNode } from "prosemirror-model";
import type { EditorState } from "prosemirror-state";
import type { NumberingDefinitions } from "../types/document.js";
type StoryListNumbering = {
    /** The story with every colliding list moved to its own ids. */
    doc: PMNode;
    /** `numbering` plus the lists the story defines. */
    numbering: NumberingDefinitions | undefined;
};
/**
 * The story in `state` as it should be written into a package whose numbering
 * is now `numbering`, and that numbering completed with the story's lists.
 */
export declare const storyListNumbering: (state: EditorState, numbering: NumberingDefinitions | undefined) => StoryListNumbering;
export {};
