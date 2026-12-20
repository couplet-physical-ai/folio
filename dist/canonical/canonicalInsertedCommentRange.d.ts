import { type DocumentOp, type OpStory } from "@stll/docx-core/ops";
import type { Document } from "../types/document.js";
export declare const plainInsertedParagraphIds: (ops: readonly DocumentOp[]) => number[] | undefined;
type InsertedCommentRangeOptions = {
    before: Document;
    after: Document;
    story: OpStory;
    ops: readonly DocumentOp[];
};
/** A compiled paragraph insertion introduces its fresh IDs in physical order. */
export declare const insertedCommentRange: ({ before, after, story, ops, }: InsertedCommentRangeOptions) => {
    firstAdded: import("@stll/docx-core").Paragraph | undefined;
    lastAdded: import("@stll/docx-core").Paragraph | undefined;
};
export {};
