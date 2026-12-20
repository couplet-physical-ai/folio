/**
 * Edit scripts: ground truth for the compare engine, by construction.
 *
 * A property test cannot assert "this redline is right" against a document it
 * only guessed at. It can assert it against a document it BUILT: take a real
 * base, apply a scripted edit directly (no tracked changes), and the result is
 * a target whose difference from the base is known exactly. `compareDocx` then
 * has to rediscover that difference, and the script says what it should have
 * found.
 *
 * Every step is applied through the same headless applier `compareDocx` writes
 * its own operations through, in `"direct"` mode — so the target is an ordinary
 * document, not one carrying revisions the comparison would have to resolve
 * first.
 *
 * Steps address blocks by their index in the base story's block list rather
 * than by id, so a generator can pick targets without first parsing the
 * document. A step that does not resolve is reported in `unresolved`, never
 * dropped: a script silently doing less than it says would weaken every
 * property built on it.
 */
import { Result } from "better-result";
import type { FolioAIEditOperation } from "../ai-edits/types.js";
import type { FolioContentFormatRange } from "./content-types.js";
import { type CompareDocxParseError, type CompareDocxSerializeError } from "./types.js";
type InsertTableRowOperation = Extract<FolioAIEditOperation, {
    type: "insertTableRow";
}>;
type TableRowPosition = NonNullable<InsertTableRowOperation["position"]>;
export declare const EDIT_SCRIPT_TABLE_ROW_POSITION: {
    readonly after: "after";
    readonly before: "before";
};
export type EditScriptStep = {
    type: "insertParagraphAfter";
    blockIndex: number;
    text: string;
} | {
    type: "deleteParagraph";
    blockIndex: number;
} | {
    type: "replaceWords";
    blockIndex: number;
    find: string;
    replace: string;
}
/** Delete the block at `blockIndex` and reinsert its text before `beforeBlockIndex`. */
 | {
    type: "moveParagraph";
    blockIndex: number;
    beforeBlockIndex: number;
}
/**
 * Break one paragraph into two at `wordIndex`, which is an inserted
 * paragraph mark and nothing else: both halves keep their words.
 */
 | {
    type: "splitParagraph";
    blockIndex: number;
    wordIndex: number;
}
/**
 * Join the block at `blockIndex` with the one after it, which is a deleted
 * paragraph mark and nothing else.
 */
 | {
    type: "mergeParagraphs";
    blockIndex: number;
} | ({
    type: "formatRange";
    blockIndex: number;
} & FolioContentFormatRange) | {
    type: "insertTableRow";
    blockIndex: number;
    position?: TableRowPosition;
    cellTexts: readonly string[];
} | {
    type: "deleteTableRow";
    blockIndex: number;
} | {
    type: "editTableCell";
    blockIndex: number;
    text: string;
};
export type EditScript = readonly EditScriptStep[];
export declare const EDIT_SCRIPT_UNRESOLVED_REASONS: readonly [
    "block-out-of-range",
    "block-not-in-table",
    "range-out-of-bounds",
    "text-not-found",
    "no-paragraph-boundary",
    "refused"
];
export type EditScriptUnresolvedReason = (typeof EDIT_SCRIPT_UNRESOLVED_REASONS)[number];
export type EditScriptUnresolvedStep = {
    step: EditScriptStep;
    reason: EditScriptUnresolvedReason;
};
export type EditScriptResult = {
    /** The base document with every applied step written in directly. */
    buffer: ArrayBuffer;
    /** The steps that reached the document, in script order. */
    applied: readonly EditScriptStep[];
    unresolved: readonly EditScriptUnresolvedStep[];
};
/**
 * Apply `script` to `base` directly and return the resulting target document.
 */
export declare const applyEditScript: (base: ArrayBuffer, script: EditScript) => Promise<Result<EditScriptResult, CompareDocxParseError | CompareDocxSerializeError>>;
export {};
