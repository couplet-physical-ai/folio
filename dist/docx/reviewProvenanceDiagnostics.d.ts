import type { ParseContext } from "./parseContext.js";
/**
 * Report each review provenance value the reader drops: a version, a field or
 * a value folio cannot read. Reading drops them and keeps the revisions; this
 * is how the host learns that it did.
 */
export declare const diagnoseReviewProvenance: (parts: ReadonlyMap<string, string>, context: ParseContext) => void;
