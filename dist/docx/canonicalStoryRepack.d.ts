/** Canonical snapshots own explicit section references; the PM projection does not. */
import type { Document } from "../types/document.js";
type CanonicalStoryRepackOptions<T> = {
    document: Document;
    repack: () => Promise<T>;
};
/** Authorize exact canonical section removals and references missing from the committed snapshot. */
export declare const repackWithCanonicalStoryRemovals: <T>({ document, repack, }: CanonicalStoryRepackOptions<T>) => Promise<T>;
export {};
