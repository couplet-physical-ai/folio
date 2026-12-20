import type { DocxConformanceClass } from "../../types/document.js";
import type { DocxArchiveOptions } from "./boundedArchive.js";
export declare const FOLIO_DOCX_CONFORMANCE_REPORT_VERSION: 1;
export declare const FOLIO_DOCX_CONFORMANCE_PROFILE: "folio-supported-v1";
export declare const FOLIO_DOCX_CONFORMANCE_CHECKS: readonly [
    "archive-safety",
    "required-parts",
    "xml-well-formedness",
    "package-roots",
    "conformance-class",
    "canonical-model"
];
export declare const FOLIO_DOCX_CONFORMANCE_ISSUE_CODES: readonly [
    "archive-load-failed",
    "archive-invalid-options",
    "archive-input-too-large",
    "archive-too-many-entries",
    "archive-entry-too-large",
    "archive-total-too-large",
    "archive-compression-ratio-exceeded",
    "required-part-missing",
    "xml-doctype-forbidden",
    "xml-not-well-formed",
    "xml-read-failed",
    "required-xml-unreadable",
    "package-root-invalid",
    "conformance-class-unknown",
    "model-invalid",
    "model-warning",
    "parser-recovery",
    "parser-unsupported",
    "parser-failed",
    "encrypted-container",
    "legacy-container",
    "container-not-zip"
];
export type FolioDocxConformanceCheckId = (typeof FOLIO_DOCX_CONFORMANCE_CHECKS)[number];
export type FolioDocxConformanceIssueCode = (typeof FOLIO_DOCX_CONFORMANCE_ISSUE_CODES)[number];
export type FolioDocxConformanceCheckStatus = "passed" | "failed" | "indeterminate" | "not-run";
export type FolioDocxConformanceStatus = "invalid" | "conformant" | "indeterminate";
export type FolioDocxConformanceIssue = {
    readonly check: FolioDocxConformanceCheckId;
    readonly code: FolioDocxConformanceIssueCode;
    readonly message: string;
    readonly severity: "error" | "warning";
    readonly part?: string;
    readonly modelPath?: string;
    readonly count?: number;
};
export type FolioDocxConformanceCheck = {
    readonly id: FolioDocxConformanceCheckId;
    readonly status: FolioDocxConformanceCheckStatus;
};
export type FolioDocxConformanceReport = {
    readonly version: typeof FOLIO_DOCX_CONFORMANCE_REPORT_VERSION;
    readonly profile: typeof FOLIO_DOCX_CONFORMANCE_PROFILE;
    readonly status: FolioDocxConformanceStatus;
    readonly conformanceClass: DocxConformanceClass;
    readonly checks: readonly FolioDocxConformanceCheck[];
    readonly issues: readonly FolioDocxConformanceIssue[];
    readonly unverifiedStandardsDimensions: readonly [
        "complete-schema-constraints",
        "markup-compatibility-processing",
        "consumer-specific-rendering"
    ];
};
export type ValidateDocxConformanceOptions = {
    readonly archive?: DocxArchiveOptions;
};
/** Assess a DOCX package against Folio's named, versioned support profile. */
export declare const validateDocxConformance: (bytes: ArrayBuffer | Uint8Array, options?: ValidateDocxConformanceOptions) => Promise<FolioDocxConformanceReport>;
