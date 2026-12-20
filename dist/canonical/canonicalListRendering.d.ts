import type { Document } from "@stll/docx-core";
import { type ListNormalizationCache } from "../docx/listModelNormalization.js";
import type { DocumentOp } from "./canonicalOperations.js";
/** Canonical edits share list model normalization with the headless projection. */
export declare const normalizeCanonicalListRendering: (document: Document, cache?: ListNormalizationCache) => {
    document: Document;
    inverse: DocumentOp[];
};
