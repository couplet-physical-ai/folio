import { type TaggedErrorClass } from "better-result";
export declare const FOLIO_DOCUMENT_METADATA_PROPERTIES: readonly [
    "title",
    "subject",
    "creator",
    "keywords",
    "description",
    "lastModifiedBy",
    "revision",
    "created",
    "modified"
];
export type FolioDocumentMetadataProperty = (typeof FOLIO_DOCUMENT_METADATA_PROPERTIES)[number];
export declare const FOLIO_DOCUMENT_PRIVACY_TRANSFORMS: readonly [
    "remove-attribution",
    "remove-timestamps",
    "remove-descriptive-metadata"
];
export type FolioDocumentPrivacyTransform = (typeof FOLIO_DOCUMENT_PRIVACY_TRANSFORMS)[number];
export declare const isFolioDocumentPrivacyTransform: (value: unknown) => value is FolioDocumentPrivacyTransform;
export type FolioDocumentPrivacyOptions = {
    transforms: readonly FolioDocumentPrivacyTransform[];
};
export type FolioDocumentPrivacyReport = {
    appliedTransforms: FolioDocumentPrivacyTransform[];
    removedMetadataProperties: FolioDocumentMetadataProperty[];
};
export type RewriteDocxMetadataPrivacyResult = {
    buffer: ArrayBuffer;
    privacyReport: FolioDocumentPrivacyReport;
};
declare const InvalidFolioDocumentPrivacyOptionsErrorBase: TaggedErrorClass<"InvalidFolioDocumentPrivacyOptionsError">;
export declare class InvalidFolioDocumentPrivacyOptionsError extends InvalidFolioDocumentPrivacyOptionsErrorBase<{
    message: string;
    receivedValue: unknown;
}> {
}
declare const FolioDocumentPrivacyArchiveErrorBase: TaggedErrorClass<"FolioDocumentPrivacyArchiveError">;
export declare class FolioDocumentPrivacyArchiveError extends FolioDocumentPrivacyArchiveErrorBase<{
    message: string;
    reason: "input-too-large" | "load-failed" | "too-many-entries" | "core-properties-too-large";
    cause?: unknown;
}> {
}
export declare const PRIVATE_METADATA_PROPERTIES_BY_TRANSFORM: {
    readonly "remove-attribution": readonly ["creator", "lastModifiedBy"];
    readonly "remove-timestamps": readonly ["created", "modified"];
    readonly "remove-descriptive-metadata": readonly [
        "title",
        "subject",
        "keywords",
        "description"
    ];
};
export declare const resolveFolioDocumentPrivacyTransforms: (transforms: unknown) => FolioDocumentPrivacyTransform[];
/** Rewrite selected package metadata fields without changing other package parts. */
export declare const rewriteDocxMetadataPrivacy: (buffer: ArrayBuffer, { transforms }: FolioDocumentPrivacyOptions) => Promise<RewriteDocxMetadataPrivacyResult>;
export {};
