import type { ZipArchive } from "@stll/docx-core/zip";
import type { RemovedSectionReference } from "../internal/sectionEndpointResolution.js";
import type { Document } from "../types/document.js";
type RemoveResolvedHeaderFooterPartsOptions = {
    document: Document;
    zip: ZipArchive;
    removedReferences: readonly RemovedSectionReference[];
    compressionLevel: number;
};
/** Remove only parts whose last selection was explicitly resolved out of the document. */
export declare const removeResolvedHeaderFooterParts: ({ document, zip, removedReferences, compressionLevel, }: RemoveResolvedHeaderFooterPartsOptions) => Promise<void>;
export {};
