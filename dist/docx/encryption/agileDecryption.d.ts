/**
 * Agile Encryption decryption (Office 2010+) using Web Crypto.
 *
 * Algorithm steps follow [MS-OFFCRYPTO] sections 2.3.4.9 through 2.3.4.15.
 *
 * @see https://learn.microsoft.com/en-us/openspecs/office_file_formats/ms-offcrypto/
 */
import type { AgileKeyMaterial } from "./encryptionInfo.js";
export declare const decryptAgileEncryptedPackage: (password: string, material: AgileKeyMaterial, encryptedPackage: Uint8Array) => Promise<Uint8Array>;
