import type { Node as PMNode } from "prosemirror-model";
import { type OpStory } from "@stll/docx-core/ops";
import type { BlockContent, Document } from "../types/document.js";
import { type CanonicalAdmission } from "./canonicalLockGuard.js";
type StoryVersion = {
    document: Document;
    projection: PMNode;
};
type CanonicalBatchReviewOptions = {
    before: StoryVersion;
    after: StoryVersion;
    story: OpStory;
    /** How the batch was admitted, which the resolutions it is proved by share. */
    admission: CanonicalAdmission;
};
/** Share the same native acceptance proof with receipts and fidelity. */
export declare const createCanonicalBatchReview: ({ before, after, story, admission, }: CanonicalBatchReviewOptions) => {
    story: OpStory;
    before: Document;
    after: Document;
    accept: () => {
        original: readonly BlockContent[];
        edited: readonly BlockContent[];
    } | null;
    reject: () => {
        original: readonly BlockContent[];
        edited: readonly BlockContent[];
    } | null;
    acceptedCommentIds(side: "before" | "after"): Set<number> | null;
};
export {};
