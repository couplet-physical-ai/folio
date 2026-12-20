import type { createCanonicalBatchReview } from "./canonicalBatchReview.js";
type CanonicalTrackedBatchFidelityOptions = {
    review: ReturnType<typeof createCanonicalBatchReview>;
    createdCommentIds: ReadonlySet<number>;
    retiredCommentIds?: readonly number[];
};
/** Check canonical review through the package model before publishing. */
export declare const canonicalTrackedBatchFidelityError: (options: CanonicalTrackedBatchFidelityOptions) => string | null;
export {};
