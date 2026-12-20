/**
 * Write a comparison's inline provenance plan (`planInlineProvenance`) as
 * document operations on the reviewed story's model.
 *
 * The plan is read off the story's projection, so each change names editor
 * positions; the projection's own addresses turn them into text positions.
 * A retained stretch records its new formatting as a tracked property change,
 * the comparison's own insertion takes it outright, and a stretch whose link
 * changes is struck and written again after itself with the revised link, as
 * is one whose hyphen the revision writes as an element instead of as text
 * (or the other way round).
 * Nothing here edits a document: the batch applies as one commit, in order.
 */
import { type DocumentOp, type TextPosition } from "@stll/docx-core/ops";
import type { FolioRevisionStamp } from "../ai-edits/applyTypes.js";
import { type ReadonlyDocument } from "../types/documentModel.js";
import { type PlannedInlineProvenance } from "./inline-provenance.js";
type InlineProvenanceOperationsOptions = {
    document: ReadonlyDocument;
    /** The plan, in document order. */
    changes: readonly PlannedInlineProvenance[];
    /** The text position an editor position of the story's projection names. */
    addressAt: (position: number) => TextPosition | null;
    revisionStamp: FolioRevisionStamp;
    author: string;
};
type InlineProvenanceOperationsResult = {
    status: "matched";
    /** Applies as one batch, in order, to `document`. */
    operations: readonly DocumentOp[];
    nextRevisionId: number;
    changedTargetBlockIds: readonly string[];
} | {
    status: "unalignable";
    detail: string;
};
/** The plan as one batch of document operations, or why one cannot be written. */
export declare const inlineProvenanceOperations: ({ document, changes, addressAt, revisionStamp, author, }: InlineProvenanceOperationsOptions) => InlineProvenanceOperationsResult;
export {};
