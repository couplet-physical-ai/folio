import type { Document } from "../types/document.js";
import type { DocumentPropertiesOptions } from "./rezip.js";
/** Create a DOCX from a document, loading the package writer on demand. */
export declare function createDocx(document: Document, properties?: DocumentPropertiesOptions): Promise<ArrayBuffer>;
