import { type TaggedErrorClass } from "better-result";
import type { DocxArchiveOptions } from "./boundedArchive.js";
import { FOLIO_DOCX_XML_PATCH_PROPOSAL_PROFILE, type FolioDocxPreparedXmlReplacement, type FolioDocxXmlPatchProposalEvaluation, type FolioDocxXmlPatchProposalLimits } from "./evaluateDocxXmlPatchProposal.js";
import { FOLIO_DOCX_CONFORMANCE_PROFILE, type FolioDocxConformanceReport } from "./validateDocxConformance.js";
export declare const FOLIO_DOCX_XML_PATCH_APPLICATION_VERSION: 1;
export declare const FOLIO_DOCX_XML_PATCH_APPLICATION_PROFILE: "folio-xml-patch-application-v1";
export type ApplyDocxXmlPatchProposalArgs = {
    readonly bytes: ArrayBuffer | Uint8Array;
    readonly proposal: unknown;
    /** Exact package paths authorized by the server-side caller. */
    readonly allowedParts: readonly string[];
    readonly validationProfile: typeof FOLIO_DOCX_CONFORMANCE_PROFILE;
    readonly archive?: DocxArchiveOptions;
    readonly limits?: FolioDocxXmlPatchProposalLimits;
};
export type FolioDocxXmlPatchApplicationReceipt = {
    readonly version: typeof FOLIO_DOCX_XML_PATCH_APPLICATION_VERSION;
    readonly profile: typeof FOLIO_DOCX_XML_PATCH_APPLICATION_PROFILE;
    readonly proposalProfile: typeof FOLIO_DOCX_XML_PATCH_PROPOSAL_PROFILE;
    readonly validationProfile: typeof FOLIO_DOCX_CONFORMANCE_PROFILE;
    readonly input: {
        readonly sha256: string;
        readonly byteLength: number;
    };
    readonly output: {
        readonly sha256: string;
        readonly byteLength: number;
    };
    readonly replacements: readonly [
        FolioDocxPreparedXmlReplacement,
        ...FolioDocxPreparedXmlReplacement[]
    ];
};
export type FolioDocxXmlPatchApplication = {
    readonly version: typeof FOLIO_DOCX_XML_PATCH_APPLICATION_VERSION;
    readonly profile: typeof FOLIO_DOCX_XML_PATCH_APPLICATION_PROFILE;
    readonly status: "proposal-rejected";
    readonly producesOutput: false;
    readonly evaluation: Extract<FolioDocxXmlPatchProposalEvaluation, {
        status: "rejected";
    }>;
    readonly conformance: null;
    readonly receipt: null;
} | {
    readonly version: typeof FOLIO_DOCX_XML_PATCH_APPLICATION_VERSION;
    readonly profile: typeof FOLIO_DOCX_XML_PATCH_APPLICATION_PROFILE;
    readonly status: "output-rejected";
    readonly producesOutput: false;
    readonly evaluation: Extract<FolioDocxXmlPatchProposalEvaluation, {
        status: "accepted";
    }>;
    readonly conformance: FolioDocxConformanceReport;
    readonly receipt: null;
} | {
    readonly version: typeof FOLIO_DOCX_XML_PATCH_APPLICATION_VERSION;
    readonly profile: typeof FOLIO_DOCX_XML_PATCH_APPLICATION_PROFILE;
    readonly status: "applied";
    readonly producesOutput: true;
    readonly evaluation: Extract<FolioDocxXmlPatchProposalEvaluation, {
        status: "accepted";
    }>;
    readonly conformance: FolioDocxConformanceReport & {
        readonly status: "conformant";
    };
    readonly receipt: FolioDocxXmlPatchApplicationReceipt;
    readonly bytes: Uint8Array;
};
declare const UnsupportedFolioDocxXmlPatchApplicationProfileErrorBase: TaggedErrorClass<"UnsupportedFolioDocxXmlPatchApplicationProfileError">;
export declare class UnsupportedFolioDocxXmlPatchApplicationProfileError extends UnsupportedFolioDocxXmlPatchApplicationProfileErrorBase<{
    message: string;
    profile: unknown;
}> {
}
declare const FolioDocxXmlPatchApplicationErrorBase: TaggedErrorClass<"FolioDocxXmlPatchApplicationError">;
export declare class FolioDocxXmlPatchApplicationError extends FolioDocxXmlPatchApplicationErrorBase<{
    message: string;
    stage: "verify" | "load" | "replace" | "generate";
    part?: string;
    cause?: unknown;
}> {
}
/** Apply a guarded XML proposal and return output only after full profile validation. */
export declare const applyDocxXmlPatchProposal: ({ bytes, proposal: rawProposal, allowedParts, validationProfile, archive, limits, }: ApplyDocxXmlPatchProposalArgs) => Promise<FolioDocxXmlPatchApplication>;
export {};
