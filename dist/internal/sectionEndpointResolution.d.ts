import type { Document, HeaderFooterType } from "../types/document.js";
export type RemovedSectionReference = {
    part: "header" | "footer";
    type: HeaderFooterType;
    relationshipId: string;
};
/**
 * Exact resolution evidence produced when tracked-change resolution removes
 * section endpoints. The tracker binds this count transition to exact endpoint
 * fingerprints; removed references bind the only relationship losses that the
 * same resolution may legitimately cause during package serialization.
 */
export type TrackedSectionEndpointRemoval = {
    type: "tracked-section-endpoint-removal";
    sourceParagraphEndpointCount: number;
    expectedParagraphEndpointCount: number;
    sourceEndpointFingerprint: string;
    expectedEndpointFingerprint: string;
    removedReferences: readonly RemovedSectionReference[];
};
type WithTrackedSectionEndpointRemovalOptions<T> = {
    document: Document;
    resolution: TrackedSectionEndpointRemoval;
    repack: () => Promise<T>;
};
/** Run one repack with an exact authorization that no public save API accepts. */
export declare const withTrackedSectionEndpointRemoval: <T>({ document, resolution, repack, }: WithTrackedSectionEndpointRemovalOptions<T>) => Promise<T>;
/** @internal Consume the active authorization once for the exact document object. */
export declare const consumeTrackedSectionEndpointRemoval: (document: Document) => TrackedSectionEndpointRemoval | null;
export {};
