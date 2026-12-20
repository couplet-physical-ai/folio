/** The one number formatter. Every number in the file is emitted through it. */
export declare const formatNumber: (value: number) => string;
/**
 * A matrix coefficient multiplies every coordinate after it, so a small one
 * keeps its leading digits where `formatNumber` would round it to zero.
 */
export declare const formatCoefficient: (value: number) => string;
export type PdfRef = {
    readonly kind: "ref";
    readonly id: number;
};
export type PdfDictEntry = readonly [string, PdfValue];
export type PdfDict = {
    readonly kind: "dict";
    readonly entries: readonly PdfDictEntry[];
};
export type PdfStream = {
    readonly kind: "stream";
    readonly dict: PdfDict;
    readonly data: Uint8Array;
};
export type PdfValue = {
    readonly kind: "null";
} | {
    readonly kind: "bool";
    readonly value: boolean;
} | {
    readonly kind: "number";
    readonly value: number;
} | {
    readonly kind: "name";
    readonly value: string;
}
/** A byte string: every code unit must be < 256 (URIs, dates, CMap names). */
 | {
    readonly kind: "asciiString";
    readonly value: string;
}
/** A text string, emitted as UTF-16BE with a BOM so any script survives. */
 | {
    readonly kind: "textString";
    readonly value: string;
}
/** Pre-formatted hex digits, for values that are already bytes (`/ID`). */
 | {
    readonly kind: "hexString";
    readonly value: string;
} | {
    readonly kind: "array";
    readonly items: readonly PdfValue[];
} | PdfDict | PdfStream | PdfRef;
export declare const pdfNull: PdfValue;
export declare const pdfBool: (value: boolean) => PdfValue;
export declare const pdfNumber: (value: number) => PdfValue;
export declare const pdfName: (value: string) => PdfValue;
export declare const pdfAsciiString: (value: string) => PdfValue;
export declare const pdfTextString: (value: string) => PdfValue;
export declare const pdfHexString: (value: string) => PdfValue;
export declare const pdfArray: (items: readonly PdfValue[]) => PdfValue;
export declare const pdfNumberArray: (values: readonly number[]) => PdfValue;
/**
 * Entries keep the order they are written in, and an `undefined` value drops
 * the key entirely: an optional entry is either present with a value or
 * absent, never `/Key null`.
 */
export declare const pdfDict: (entries: readonly (readonly [string, PdfValue | undefined])[]) => PdfDict;
export declare const pdfStream: (dict: PdfDict, data: Uint8Array) => PdfStream;
export declare const deflateForPdf: (data: Uint8Array) => Uint8Array;
/** A `/FlateDecode` stream: the one place raw bytes become a compressed one. */
export declare const pdfFlateStream: (entries: readonly (readonly [string, PdfValue | undefined])[], data: Uint8Array) => PdfStream;
export type PdfDocumentOptions = {
    readonly rootRef: PdfRef;
    readonly infoRef: PdfRef;
    /** Two copies of this hex digest become `/ID`. */
    readonly idHex: (bodyBytes: Uint8Array) => string;
};
export type PdfDocument = {
    /** Reserves an object number; the value may be supplied later. */
    readonly allocate: () => PdfRef;
    readonly define: (ref: PdfRef, value: PdfValue) => void;
    readonly add: (value: PdfValue) => PdfRef;
    readonly serialize: (options: PdfDocumentOptions) => Uint8Array;
};
export declare const createPdfDocument: () => PdfDocument;
