/**
 * A batch's comments run before its edits, and each comment reference is one
 * unit of its paragraph's offset space. An edit resolved against the
 * document before the batch reads its positions past the references the
 * batch's comments put at or before them, as the same edit reads them once
 * those comments stand.
 */
import { type EditorIntent, type TextPosition } from "@stll/docx-core/ops";
import type { Document } from "../types/document.js";
type BatchReferenceShiftOptions = {
    /** The document before the batch. */
    before: Document;
    /** The document once the batch's comments stand, before its edits. */
    commented: Document;
};
/** Map a pre-batch position past the references the batch's comments added at or before it. */
export declare const batchCommentReferenceShift: ({ before, commented, }: BatchReferenceShiftOptions) => ((position: TextPosition) => TextPosition);
/** An intent with every text position it names mapped. */
export declare const mapIntentPositions: (intent: EditorIntent, map: (position: TextPosition) => TextPosition) => EditorIntent;
export {};
