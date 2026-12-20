export type CompoundFileReader = {
    /** Whether a stream exists at the path, without reading it. */
    hasStream: (absolutePath: string) => boolean;
    readStream: (absolutePath: string) => Uint8Array | null;
};
export declare const openCompoundFile: (data: ArrayBuffer | Uint8Array) => CompoundFileReader;
export type EncryptedPackageStreams = {
    encryptionInfo: Uint8Array;
    encryptedPackage: Uint8Array;
};
export declare const readEncryptedPackageStreams: (data: ArrayBuffer | Uint8Array) => EncryptedPackageStreams;
/** What a compound file holds, as far as opening an encrypted package cares. */
export declare const COMPOUND_FILE_CONTENTS: {
    readonly encryptedPackage: "encrypted-package";
    readonly otherFormat: "other-format";
    readonly unreadable: "unreadable";
};
export type CompoundFileContents = (typeof COMPOUND_FILE_CONTENTS)[keyof typeof COMPOUND_FILE_CONTENTS];
/**
 * What a compound file holds. A file that does not read is `unreadable`, not
 * `otherFormat`: a damaged encrypted package is not a legacy document.
 */
export declare const compoundFileContents: (data: ArrayBuffer | Uint8Array) => CompoundFileContents;
