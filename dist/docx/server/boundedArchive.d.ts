import { type TaggedErrorClass } from "better-result";
import { type XmlResourceLimits } from "@stll/docx-core/xml/limits";
declare const DocxArchiveErrorBase: TaggedErrorClass<"DocxArchiveError">;
/** Error raised when a DOCX archive cannot be loaded within configured limits. */
export declare class DocxArchiveError extends DocxArchiveErrorBase<{
    message: string;
    reason: "load-failed" | "input-too-large" | "too-many-entries" | "entry-too-large" | "total-too-large" | "compression-ratio-exceeded" | "invalid-options";
    cause?: unknown;
}> {
}
export type DocxArchiveOptions = {
    maxInputBytes?: number;
    /**
     * Inflated bytes allowed in one entry a reader reads. Left unset, an entry
     * nothing reads is bounded by `maxTotalBytes` only, as the unzip bounds it;
     * set, it bounds every entry the archive declares as well.
     */
    maxEntryBytes?: number;
    maxTotalBytes?: number;
    maxEntries?: number;
    /**
     * Most inflated bytes allowed per compressed byte, for each markup or text
     * entry and for the package as a whole. Binary entries are bounded by the
     * byte limits and the package ratio only, and entries and packages under
     * 4 MiB inflated are exempt. Defaults to 200.
     */
    maxCompressionRatio?: number;
    /**
     * Bounds on parsed XML structure, applied to every XML part this archive
     * hands out as a string.
     *
     * Every consumer of `readEntryString` parses the result into an object tree,
     * and the byte caps above bound the markup, not the tree. Enforcing the
     * element and attribute bounds here rather than at each parse site means a
     * new consumer is bounded by construction: there is no way to obtain a part
     * string from this archive that has not been counted.
     */
    xmlLimits?: Partial<XmlResourceLimits>;
};
export type DocxArchiveEntry = {
    readonly path: string;
    readonly declaredUncompressedBytes: number;
};
export type DocxArchiveReadOptions = {
    maxBytes?: number;
};
export type DocxArchive = {
    entries: readonly string[];
    entryMetadata: readonly DocxArchiveEntry[];
    readEntryString: (path: string) => Promise<string | null>;
    readEntryUint8: (path: string, options?: DocxArchiveReadOptions) => Promise<Uint8Array | null>;
};
export declare const loadDocxArchive: (bytes: ArrayBuffer | Uint8Array, options?: DocxArchiveOptions) => Promise<DocxArchive>;
export {};
