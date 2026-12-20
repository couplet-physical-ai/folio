/**
 * OOXML container format detection (ZIP vs encrypted OLE compound file).
 *
 * @see https://learn.microsoft.com/en-us/openspecs/office_file_formats/ms-offcrypto/
 */
export declare const DOCX_CONTAINER_TYPES: {
    readonly ZIP: "zip";
    readonly CFB: "cfb";
    readonly UNKNOWN: "unknown";
};
export type DocxContainerType = (typeof DOCX_CONTAINER_TYPES)[keyof typeof DOCX_CONTAINER_TYPES];
export declare const detectDocxContainerType: (data: ArrayBuffer | Uint8Array) => DocxContainerType;
