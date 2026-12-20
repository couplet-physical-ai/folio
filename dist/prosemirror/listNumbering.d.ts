import type { Node as PMNode, ResolvedPos } from "prosemirror-model";
/**
 * Which numbering instance a list command puts a paragraph in, and the
 * *Restart Numbering*, *Continue Numbering* and *Set Numbering Value* commands.
 *
 * A paragraph made into a list item continues the list directly above or below
 * it when that list is of the requested kind (and, for a typed marker, has the
 * typed format). Otherwise it starts a new list: a new `w:num`, defined on the
 * paragraphs it numbers (see `docx/listNumberingInstances.ts`). A list that a
 * paragraph style supplies (a heading's numbering from `styles.xml`) is never
 * joined implicitly; it belongs to the style, not to the body text around it.
 *
 * Every change made while suggesting is recorded as one `w:pPrChange` per
 * paragraph. A paragraph that already carries one keeps a single record whose
 * previous state is the paragraph's original, so rejecting it restores what the
 * paragraph was before any of the tracked changes.
 */
import type { Command, EditorState, Transaction } from "prosemirror-state";
import { type ListKind, type ListLevelFormat } from "../docx/listNumberingInstances.js";
import { type NumberingMap } from "../docx/numberingParser.js";
import type { ListLevel } from "../types/document.js";
import { type DirectParagraphIndentation } from "./paragraphIndentation.js";
import type { ParagraphAttrs } from "./schema/nodes.js";
/** What a list command or typed marker asks for. */
export type ListRequest = {
    kind: ListKind;
    /**
     * The first level's format. A neighbouring list is continued only when its
     * level has this format; a new list is defined with it.
     */
    format?: ListLevelFormat | undefined;
    /** The value a new list's first item shows. */
    start?: number | undefined;
};
/** Where the paragraphs a command numbers go. */
type ListTarget = {
    numId: number;
    /** The level a paragraph that is not yet a list item takes. */
    ilvl: number;
    /** Definitions the target is resolved in, including one minted for it. */
    numbering: NumberingMap;
};
type ResolveListTargetOptions = {
    numbering: NumberingMap | null;
    $from: ResolvedPos;
    $to: ResolvedPos;
    /** Candidate requests, most likely first (see `listRequestsForMarker`). */
    requests: readonly ListRequest[];
};
/**
 * The instance the package already defines for `request` that no paragraph
 * of the story refers to (`referenced`): a new list takes it before one is
 * minted. One rule for both engines.
 */
export declare const unusedListInstanceFor: (numbering: NumberingMap, referenced: ReadonlySet<number>, request: ListRequest) => number | undefined;
/**
 * The list a paragraph range joins: the list directly above it, else the one
 * directly below it, when it matches one of `requests`; otherwise a new list:
 * an unused instance the package already defines for the first request, or
 * one defined for it.
 */
export declare const resolveListTarget: ({ numbering, $from, $to, requests, }: ResolveListTargetOptions) => ListTarget | null;
/**
 * Normalize a plain paragraph's direct `w:ind` when toggling a list on: clear
 * leading/first-line indents sitting at the margin (`0`) or at the target list
 * level's marker position so explicit `left=0`/`firstLine=0` does not override
 * the list level, while preserving intentional user indents and `indentRight`.
 */
export declare const normalizeDirectIndentationForNewListItem: (direct: DirectParagraphIndentation | undefined, levelPPr: ListLevel["pPr"] | undefined) => DirectParagraphIndentation | undefined;
/** A paragraph's attrs as an item of `numId` at `ilvl`, resolved in `numbering`. */
export declare const listItemAttrs: (attrs: Readonly<ParagraphAttrs>, { numId, ilvl }: {
    numId: number;
    ilvl: number;
}, numbering: NumberingMap) => Record<string, unknown>;
type ParagraphUpdate = {
    pos: number;
    node: PMNode;
    next: Record<string, unknown>;
};
type ApplyParagraphUpdatesOptions = {
    tr: Transaction;
    state: EditorState;
    updates: readonly ParagraphUpdate[];
};
/**
 * Write `updates` into `tr`, each recorded as a tracked change while the
 * editor is suggesting. `pos` is a position in `tr.doc`.
 */
export declare const applyParagraphUpdates: ({ tr, state, updates, }: ApplyParagraphUpdatesOptions) => void;
/**
 * Start the list over at `value` from the selected item: *Set Numbering
 * Value* with *Start new list*. The item and every later item of
 * its list move to a new instance of the same definition, whose
 * `w:startOverride` at the item's level is `value`.
 */
export declare const setNumberingValue: (value: number) => Command;
/** *Restart at 1*: the selected item starts its list over at one. */
export declare const restartNumbering: Command;
/**
 * *Continue Numbering*: the selected item and the rest of its list
 * join the nearest earlier list of the same kind, so their numbers carry on
 * from it. Not applicable when no such list precedes the item.
 */
export declare const continueNumbering: Command;
/** What a context menu offers for the item the selection is in. */
export type ListNumberingMenuState = {
    readonly type: "none";
} | {
    readonly type: "listItem";
    readonly canContinue: boolean;
};
export declare const NO_LIST_NUMBERING_MENU: {
    readonly type: "none";
};
/**
 * Whether the selection is in a list item whose numbering can be restarted
 * or set, and whether an earlier list lets it continue: the enabled state of
 * those menu entries.
 */
export declare const listNumberingMenuState: (state: EditorState) => ListNumberingMenuState;
export {};
