export type AgileKeyMaterial = {
    packageSalt: Uint8Array;
    packageKeyBits: number;
    packageHash: string;
    packageHashBytes: number;
    cipherBlockBytes: number;
    cipherName: string;
    cipherMode: string;
    passwordIterations: number;
    passwordSalt: Uint8Array;
    passwordHash: string;
    passwordKeyBits: number;
    passwordBlockBytes: number;
    encryptedVerifierInput: Uint8Array;
    encryptedVerifierDigest: Uint8Array;
    encryptedIntermediateKey: Uint8Array;
    encryptedIntegrityKey: Uint8Array;
    encryptedIntegrityDigest: Uint8Array;
};
export type AgileEncryptionDescriptor = {
    scheme: "agile";
    material: AgileKeyMaterial;
};
/**
 * Cap on `encryptedKey/@spinCount`. MS-OFFCRYPTO's documented default is
 * 100,000; a hostile/corrupt value here would drive `hashPassword`'s
 * per-iteration WebCrypto digest loop (agileDecryption.ts) an
 * attacker-chosen number of times, so reject anything past a generous
 * multiple of that default instead of trusting the file.
 */
export declare const MAX_SPIN_COUNT = 200000;
export declare const parseAgileEncryptionInfo: (stream: Uint8Array) => AgileEncryptionDescriptor;
