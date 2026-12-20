import { type TaggedErrorClass } from "better-result";
import type { DocxArchiveOptions } from "./boundedArchive.js";
export declare const FOLIO_DOCX_XML_PATCH_PROPOSAL_VERSION: 1;
export declare const FOLIO_DOCX_XML_PATCH_PROPOSAL_PROFILE: "folio-xml-patch-proposal-v1";
export declare const FOLIO_DOCX_XML_PATCH_PROPOSAL_DEFAULTS: Readonly<{
    readonly maxReplacements: 16;
    readonly maxPartBytes: number;
    readonly maxTotalBytes: number;
}>;
export declare const FOLIO_DOCX_XML_PATCH_PROPOSAL_ISSUE_CODES: readonly [
    "invalid-proposal",
    "unsupported-version",
    "too-many-replacements",
    "duplicate-part",
    "invalid-part-path",
    "invalid-base-sha256",
    "part-not-allowed",
    "part-not-found",
    "part-not-xml",
    "replacement-too-large",
    "replacements-too-large",
    "xml-doctype-forbidden",
    "xml-not-well-formed",
    "xml-encoding-mismatch",
    "base-hash-mismatch",
    "package-inspection-failed"
];
export type FolioDocxXmlPatchProposalIssueCode = (typeof FOLIO_DOCX_XML_PATCH_PROPOSAL_ISSUE_CODES)[number];
export type FolioDocxXmlReplacement = {
    readonly path: string;
    readonly baseSha256: string;
    readonly replacementXml: string;
};
export type FolioDocxXmlPatchProposal = {
    readonly version: typeof FOLIO_DOCX_XML_PATCH_PROPOSAL_VERSION;
    readonly replacements: readonly [
        FolioDocxXmlReplacement,
        ...FolioDocxXmlReplacement[]
    ];
};
export type FolioDocxXmlPatchProposalLimits = {
    readonly maxReplacements?: number;
    readonly maxPartBytes?: number;
    readonly maxTotalBytes?: number;
};
export type EvaluateDocxXmlPatchProposalArgs = {
    readonly bytes: ArrayBuffer | Uint8Array;
    readonly proposal: unknown;
    /** Exact package paths authorized by the server-side caller. */
    readonly allowedParts: readonly string[];
    readonly archive?: DocxArchiveOptions;
    readonly limits?: FolioDocxXmlPatchProposalLimits;
};
export type FolioDocxXmlPatchProposalIssue = {
    readonly code: FolioDocxXmlPatchProposalIssueCode;
    readonly message: string;
    readonly proposalPath?: string;
    readonly part?: string;
};
export type FolioDocxPreparedXmlReplacement = {
    readonly path: string;
    readonly baseSha256: string;
    readonly currentSha256: string;
    readonly replacementSha256: string;
    readonly replacementByteLength: number;
    readonly encoding: "utf-8";
};
export type FolioDocxXmlPatchProposalEvaluation = {
    readonly version: typeof FOLIO_DOCX_XML_PATCH_PROPOSAL_VERSION;
    readonly profile: typeof FOLIO_DOCX_XML_PATCH_PROPOSAL_PROFILE;
    readonly status: "accepted";
    readonly producesOutput: false;
    readonly issues: readonly [];
    readonly replacements: readonly [
        FolioDocxPreparedXmlReplacement,
        ...FolioDocxPreparedXmlReplacement[]
    ];
    readonly limits: Required<FolioDocxXmlPatchProposalLimits>;
} | {
    readonly version: typeof FOLIO_DOCX_XML_PATCH_PROPOSAL_VERSION;
    readonly profile: typeof FOLIO_DOCX_XML_PATCH_PROPOSAL_PROFILE;
    readonly status: "rejected";
    readonly producesOutput: false;
    readonly issues: readonly [
        FolioDocxXmlPatchProposalIssue,
        ...FolioDocxXmlPatchProposalIssue[]
    ];
    readonly replacements: readonly [];
    readonly limits: Required<FolioDocxXmlPatchProposalLimits>;
};
declare const InvalidFolioDocxXmlPatchProposalErrorBase: TaggedErrorClass<"InvalidFolioDocxXmlPatchProposalError">;
export declare class InvalidFolioDocxXmlPatchProposalError extends InvalidFolioDocxXmlPatchProposalErrorBase<{
    message: string;
    path: string;
    reason: string;
}> {
}
declare const InvalidFolioDocxXmlPatchProposalOptionsErrorBase: TaggedErrorClass<"InvalidFolioDocxXmlPatchProposalOptionsError">;
export declare class InvalidFolioDocxXmlPatchProposalOptionsError extends InvalidFolioDocxXmlPatchProposalOptionsErrorBase<{
    message: string;
    path: string;
}> {
}
export declare const parseFolioDocxXmlPatchProposal: (value: unknown) => FolioDocxXmlPatchProposal;
export declare const evaluateDocxXmlPatchProposal: ({ bytes, proposal: rawProposal, allowedParts, archive, limits: rawLimits, }: EvaluateDocxXmlPatchProposalArgs) => Promise<FolioDocxXmlPatchProposalEvaluation>;
export {};
