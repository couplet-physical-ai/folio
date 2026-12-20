/**
 * The check an operation batch's result passes before it is committed.
 *
 * An operation that reaches the document is a promise that the document can
 * still be saved: the batch reports it as applied, issues a receipt and an
 * undo handle, and the next thing the caller does may be `save()`. The model
 * validator the save runs (`validateFolioDocumentModel`, the one
 * `repackDocx` asserts) is therefore the judge here too, run on what the
 * batch produced, while the batch can still be refused.
 *
 * Two constraints shape it:
 *
 * - Cost. Converting a whole story back to the model and validating it costs
 *   about as much as the apply itself on a long document. A batch only
 *   changes the top-level blocks it touched, and ProseMirror keeps every
 *   untouched child node by identity, so only the window between the first
 *   and the last changed child is converted and validated.
 * - Blame. The apply layer holds the story, not the package: comments, notes
 *   and header/footer parts are the host's. A window can therefore report an
 *   error the batch did not cause (a comment the package defines, a range the
 *   window cuts). Only an error the same window did not already have before
 *   the batch counts; an error the document already carried is the
 *   document's, and refusing every later edit near it would help no one.
 */
import { type Node as PMNode } from "prosemirror-model";
import type { ValidateDocumentModelIssue } from "@stll/docx-core";
import type { NumberingDefinitions } from "../types/document.js";
/** What the story's package knows that the story itself does not. */
export type FolioOperationResultValidationContext = {
    /**
     * The document's numbering definitions; `null` when the story states none,
     * `undefined` when it cannot say (no numbering plugin), which leaves
     * numbering references unchecked.
     */
    numbering: NumberingDefinitions | null | undefined;
    /** Comment ids the batch allocated; the host holds the comments themselves. */
    createdCommentIds: readonly number[];
    /**
     * The author the host stamps on those comments, when the batch names one;
     * the host writes the batch's author, so a blank one fails there too.
     */
    commentAuthor?: string;
};
type ChangedWindow = {
    from: number;
    beforeTo: number;
    afterTo: number;
};
/**
 * The top-level children that differ between two versions of one story,
 * found by node identity from both ends. `null` when every child is shared.
 */
export declare const changedTopLevelWindow: (before: PMNode, after: PMNode) => ChangedWindow | null;
/**
 * The save-validator errors the batch introduced: errors in the changed window
 * of `after` that the same window of `before` did not already report. Empty
 * when the result is as saveable as the story it started from.
 */
export declare const findIntroducedModelErrors: (before: PMNode, after: PMNode, context: FolioOperationResultValidationContext) => ValidateDocumentModelIssue[];
export declare const describeModelError: ({ path, message, }: ValidateDocumentModelIssue) => string;
export {};
