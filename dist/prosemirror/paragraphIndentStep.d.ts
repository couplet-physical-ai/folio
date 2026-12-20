import type { Node as PMNode } from "prosemirror-model";
import type { Command, EditorState } from "prosemirror-state";
import { type CanonicalCommandIntent } from "./canonicalCommands.js";
/** One indent step: half an inch. */
export declare const INDENT_STEP_TWIPS = 720;
export type IndentStepDirection = "increase" | "decrease";
/**
 * The left indent one step gives `paragraph`, or `null` to state none.
 * A decrease stops at the margin.
 */
export declare const steppedIndentLeft: (paragraph: PMNode, direction: IndentStepDirection, amount?: number) => number | null;
/** The indent attributes one Tab or Shift+Tab writes on one paragraph. */
type TabIndentPatch = {
    readonly indentLeft?: number | null;
    readonly indentFirstLine?: number | null;
    readonly hangingIndent?: null;
};
/** One paragraph's indent edit, by the paragraph's position. */
export type TabIndentEdit = {
    readonly position: number;
    readonly patch: TabIndentPatch;
};
/**
 * What Tab (`increase`) or Shift+Tab (`decrease`) does at a selection outside
 * a table cell. Both the keymap and the canonical input boundary act on it,
 * so the two never disagree.
 *
 * - `list`: a covered paragraph is a list paragraph, so the list owns the
 *   key: the covered list paragraphs (`positions`) change level and other
 *   paragraphs keep their indent. This holds wherever the selection starts,
 *   in a list paragraph or before one.
 * - `indent`: the key changes indents and keeps the text. Over two or more
 *   paragraphs, each one's left indent (`w:ind/@w:left`) takes one step. At
 *   the very start of one paragraph, Tab sets a first-line indent
 *   (`w:ind/@w:firstLine`) of one step; when the first line already has one
 *   step or more, or hangs, Tab steps the left indent instead. Shift+Tab
 *   clears the paragraph's own first-line indent, and otherwise steps the left
 *   indent back.
 * - `plain`: anywhere else Tab types a tab character over the selection and
 *   Shift+Tab does nothing. A caret in an empty paragraph types a tab: there
 *   is no first line to indent yet.
 */
export type TabKeyAction = {
    readonly kind: "list";
    readonly positions: readonly number[];
} | {
    readonly kind: "indent";
    readonly edits: readonly TabIndentEdit[];
} | {
    readonly kind: "plain";
};
/** What Tab or Shift+Tab does at the selection of `state`; see {@link TabKeyAction}. */
export declare const tabKeyAction: (state: EditorState, direction: IndentStepDirection) => TabKeyAction;
/** The canonical edits of a Tab or Shift+Tab indent, if the key indents. */
export declare const tabIndentIntents: (state: EditorState, direction: IndentStepDirection) => CanonicalCommandIntent[] | undefined;
/** Tab (`increase`) or Shift+Tab (`decrease`) when the key indents. */
export declare const tabIndent: (direction: IndentStepDirection) => Command;
export {};
