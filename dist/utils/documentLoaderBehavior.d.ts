import type { Document } from "../types/document.js";
import type { DocxInput } from "./docxInput.js";
export type DocumentLoadSource = {
    type: "buffer";
    buffer: DocxInput;
} | {
    type: "parsed-document";
    document: Document;
} | {
    type: "none";
};
export declare const getDocumentLoadSource: ({ documentBuffer, initialDocument, }: {
    documentBuffer: DocxInput | null | undefined;
    initialDocument: Document | null | undefined;
}) => DocumentLoadSource;
