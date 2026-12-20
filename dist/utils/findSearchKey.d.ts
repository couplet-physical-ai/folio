import type { Document } from "../types/document.js";
import type { FindOptions, FindSearchContext } from "./findReplace.js";
/** Every matching option must make an explicit decision in the search key. */
export declare const createFindQueryKey: (query: string, options: FindOptions) => string;
type FindSearchKeyOptions = {
    query: string;
    options: FindOptions;
    document: Document;
    /** Immutable editor document identity, changed by every body transaction. */
    bodyVersion?: object;
    context?: FindSearchContext;
};
/**
 * Getters can return fresh model clones. Keep the immutable body version and
 * snapshot package stories separately: secondary edits do not change that body.
 * Story enumeration also binds this snapshot to the package's story resolver.
 */
export declare const createFindSearchKey: ({ query, options, document, bodyVersion, context, }: FindSearchKeyOptions) => {
    query: string;
    bodyVersion: string | object;
    documentVersion: string;
    storyScope: string;
};
export declare const sameFindSearchKey: (previous: ReturnType<typeof createFindSearchKey> | null, current: ReturnType<typeof createFindSearchKey>) => boolean;
/** Secondary edits cannot acknowledge a pending body replacement. */
export declare const sameFindBodyVersion: (previous: ReturnType<typeof createFindSearchKey>, current: ReturnType<typeof createFindSearchKey>) => boolean;
export {};
