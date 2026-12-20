import { type RevisionDecision } from "@stll/docx-core/ops";
import type { BlockContent, Paragraph } from "../types/document.js";
export type IsolatedTextChange = {
    before: Paragraph;
    after: Paragraph;
    beforeIds: number[];
    afterIds: number[];
};
type VerifyWholeTextBatchOptions = {
    changes: readonly IsolatedTextChange[];
    resolve: (paragraphs: Paragraph[], revisionIds: readonly number[], decision: RevisionDecision) => readonly BlockContent[] | undefined;
};
type WholeTextBatchVerdict = {
    type: "verified";
} | {
    type: "fallback";
    reason: "singleChange" | "shape" | "sharedIdentity" | "resolution" | "content";
};
/** Zero-depth whole-text changes with distinct IDs cannot join two paragraphs. */
export declare const verifyWholeTextBatch: ({ changes, resolve, }: VerifyWholeTextBatchOptions) => WholeTextBatchVerdict;
export {};
