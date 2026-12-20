/** Byte helpers shared by MS-CFB and MS-OFFCRYPTO agile decryption. */
export declare const joinBytes: (parts: readonly Uint8Array[]) => Uint8Array;
export declare const writeUint32Le: (value: number) => Uint8Array;
export declare const passwordToUtf16Le: (text: string) => Uint8Array<ArrayBuffer>;
export declare const bytesEqual: (left: Uint8Array, right: Uint8Array) => boolean;
export declare const toArrayBuffer: (bytes: Uint8Array) => ArrayBuffer;
export declare const decodeBase64: (text: string) => Uint8Array<ArrayBuffer>;
export declare const padToBlock: (bytes: Uint8Array, blockSize: number, padByte?: number) => Uint8Array;
