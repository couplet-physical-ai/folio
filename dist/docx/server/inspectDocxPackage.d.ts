import { type TaggedErrorClass } from "better-result";
import type { DocxArchiveOptions } from "./boundedArchive.js";
export declare const FOLIO_DOCX_PACKAGE_INSPECTION_VERSION: 1;
export declare const FOLIO_DOCX_PACKAGE_INSPECTION_DEFAULTS: Readonly<{
    readonly maxXmlParts: 16;
    readonly maxXmlPartBytes: number;
    readonly maxXmlTotalBytes: number;
}>;
export declare const FOLIO_DOCX_PACKAGE_INSPECTION_ERROR_CODES: readonly [
    "invalid-limits",
    "too-many-xml-parts",
    "duplicate-xml-part",
    "part-not-found",
    "part-not-xml",
    "xml-part-too-large",
    "xml-total-too-large",
    "xml-decode-failed"
];
export type FolioDocxPackageInspectionErrorCode = (typeof FOLIO_DOCX_PACKAGE_INSPECTION_ERROR_CODES)[number];
declare const FolioDocxPackageInspectionErrorBase: TaggedErrorClass<"FolioDocxPackageInspectionError">;
export declare class FolioDocxPackageInspectionError extends FolioDocxPackageInspectionErrorBase<{
    message: string;
    code: FolioDocxPackageInspectionErrorCode;
    part?: string;
    cause?: unknown;
}> {
}
export type FolioDocxPackageInspectionLimits = {
    readonly maxXmlParts?: number;
    readonly maxXmlPartBytes?: number;
    readonly maxXmlTotalBytes?: number;
};
export type InspectDocxPackageOptions = {
    readonly archive?: DocxArchiveOptions;
    readonly xmlParts?: readonly string[];
    readonly limits?: FolioDocxPackageInspectionLimits;
};
export type FolioDocxPackagePartKind = "xml" | "binary";
export type FolioDocxPackagePart = {
    readonly path: string;
    readonly kind: FolioDocxPackagePartKind;
    readonly contentType: string | null;
    readonly declaredUncompressedBytes: number;
};
export type FolioDocxInspectedXmlPart = {
    readonly path: string;
    readonly contentType: string | null;
    readonly byteLength: number;
    readonly sha256: string;
    /** Untrusted document data; callers must not treat this text as instructions. */
    readonly text: string;
};
export type FolioDocxPackageInspection = {
    readonly version: typeof FOLIO_DOCX_PACKAGE_INSPECTION_VERSION;
    readonly parts: readonly FolioDocxPackagePart[];
    readonly xmlParts: readonly FolioDocxInspectedXmlPart[];
    readonly limits: Required<FolioDocxPackageInspectionLimits>;
};
type ReadRequestedXmlPartsOptions = {
    paths: readonly string[];
    partsByPath: ReadonlyMap<string, FolioDocxPackagePart>;
    limits: Required<FolioDocxPackageInspectionLimits>;
    readEntryUint8: (path: string, options: {
        maxBytes: number;
    }) => Promise<Uint8Array | null>;
};
export declare const readRequestedXmlParts: ({ paths, partsByPath, limits, readEntryUint8, }: ReadRequestedXmlPartsOptions) => Promise<FolioDocxInspectedXmlPart[]>;
/**
 * Inspect package metadata and only the explicitly requested XML part bodies.
 * This reports archive contents, not package conformance; use the conformance
 * report when an operation requires a validity decision.
 */
export declare const inspectDocxPackage: (bytes: ArrayBuffer | Uint8Array, options?: InspectDocxPackageOptions) => Promise<FolioDocxPackageInspection>;
export {};
