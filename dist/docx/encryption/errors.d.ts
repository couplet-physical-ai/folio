import { type TaggedErrorClass } from "better-result";
/** Machine-readable codes for password-protected OOXML failures. */
export declare const DOCX_ENCRYPTION_ERROR_CODES: {
    readonly PASSWORD_REQUIRED: "DOCX_PASSWORD_REQUIRED";
    readonly PASSWORD_INVALID: "DOCX_PASSWORD_INVALID";
    readonly ENCRYPTION_UNSUPPORTED: "DOCX_ENCRYPTION_UNSUPPORTED";
    readonly DECRYPTION_FAILED: "DOCX_DECRYPTION_FAILED";
    /** A compound file that holds no encrypted OOXML package, such as a legacy `.doc`. */
    readonly LEGACY_FORMAT: "DOCX_LEGACY_FORMAT";
};
/** Why a compound file that holds no encrypted OOXML package does not open. */
export declare const LEGACY_CONTAINER_MESSAGE = "This file is a compound file without an encrypted OOXML package, such as a legacy binary .doc; only .docx documents open.";
export type DocxEncryptionErrorCode = (typeof DOCX_ENCRYPTION_ERROR_CODES)[keyof typeof DOCX_ENCRYPTION_ERROR_CODES];
declare const DocxEncryptionErrorBase: TaggedErrorClass<"DocxEncryptionError">;
export declare class DocxEncryptionError extends DocxEncryptionErrorBase<{
    message: string;
    code: DocxEncryptionErrorCode;
    cause?: unknown;
}> {
}
export declare const isDocxEncryptionError: (error: unknown) => error is DocxEncryptionError;
export {};
