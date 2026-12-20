import { type BilingualRow, type CreateBilingualDocumentOptions } from "./createBilingualDocument.js";
export type CreateBilingualDocxOptions = Omit<CreateBilingualDocumentOptions, "editableParagraphIds">;
export type CreateBilingualDocxResult = {
    buffer: ArrayBuffer;
    rows: BilingualRow[];
    warnings: string[];
};
/**
 * Bytes-in / bytes-out form of {@link createBilingualDocument}: stamp every
 * paragraph with a `paraId` (so left-column rows are addressable later), parse
 * the DOCX (no font preloading, so it never touches the DOM), lay the body out
 * as a two-column table, and repack onto the original package so theme, fonts,
 * media, headers and footers carry over untouched.
 */
export declare function createBilingualDocx(input: ArrayBuffer | Uint8Array, options: CreateBilingualDocxOptions): Promise<CreateBilingualDocxResult>;
/** Bytes-in form of {@link readBilingualDocument}. */
export declare function readBilingualDocx(input: ArrayBuffer | Uint8Array): Promise<BilingualRow[]>;
