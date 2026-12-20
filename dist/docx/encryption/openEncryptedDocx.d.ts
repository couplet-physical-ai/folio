/**
 * Decrypt password-protected OOXML before ZIP extraction.
 *
 * Implementation is derived from [MS-OFFCRYPTO] and [MS-CFB] only.
 *
 * @see https://learn.microsoft.com/en-us/openspecs/office_file_formats/ms-offcrypto/
 */
export type DecryptDocxOptions = {
    /** Password for Agile-encrypted .docx files (Office 2010+). */
    password?: string | undefined;
};
export type DecryptDocxResult = {
    /** Plaintext OOXML ZIP bytes, or the original buffer when unencrypted. */
    data: ArrayBuffer;
    /** True when the input was an encrypted CFB container and decryption ran. */
    wasEncrypted: boolean;
};
/**
 * Decrypt a password-protected `.docx` when needed, or return the input unchanged.
 *
 * Supports Agile Encryption (Office 2010+). Standard Encryption and legacy RC4
 * are rejected with `DOCX_ENCRYPTION_UNSUPPORTED`.
 *
 * Save produces a standard unencrypted OOXML ZIP; folio does not re-encrypt on export.
 */
export declare const decryptDocxIfNeeded: (data: ArrayBuffer | Uint8Array, options?: DecryptDocxOptions) => Promise<DecryptDocxResult>;
/** Open a `.docx` buffer for parsing: decrypt when encrypted, then return the ZIP bytes. */
export declare const openDocxBuffer: (data: ArrayBuffer | Uint8Array, options?: DecryptDocxOptions) => Promise<ArrayBuffer>;
