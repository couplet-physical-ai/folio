import type { Document } from "../types/document.js";
/**
 * Version 3 renamed the model's `bidiWrapper` to `inlineWrapper` and gave it a
 * `kind`. The codec serialises the model itself, so a version-2 envelope holds
 * paragraph content under the old discriminator: the model validator would
 * reject it, and a reader that did not validate would drop the wrapper. The
 * envelope is a local draft of one editing session, so it is refused and
 * re-taken rather than migrated.
 */
export declare const AUTOSAVE_FORMAT_VERSION = 3;
export type DecodedAutoSave = {
    document: Document;
    savedAt: string;
    version: typeof AUTOSAVE_FORMAT_VERSION;
};
export type EncodedAutoSaveDocument = {
    json: string;
};
export declare const encodeAutoSaveDocument: (document: Document) => EncodedAutoSaveDocument;
export declare const encodeAutoSaveEnvelopeFromDocument: (document: EncodedAutoSaveDocument, savedAt: string) => string;
export declare const encodeAutoSaveEnvelope: (document: Document, savedAt: string) => string;
export declare const decodeAutoSaveEnvelope: (json: string) => DecodedAutoSave | null;
