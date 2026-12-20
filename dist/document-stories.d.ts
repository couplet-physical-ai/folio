import type { FolioDocumentStoryHandle } from "./ai-edits/headless.js";
export type FolioDocumentStoryPair = {
    baseStory: FolioDocumentStoryHandle | null;
    revisedStory: FolioDocumentStoryHandle | null;
};
/**
 * Pair two packages' stories: by identity first, then, for headers and
 * footers, by kind and document order.
 *
 * A relationship id names a part inside ONE package. Two revisions of one file
 * carry it forward, so matching on it pairs the right header exactly and is
 * tried first. Two independently authored files do not: `rId6` in one has
 * nothing to do with `rId6` in the other, and matching on it alone left every
 * header and footer of such a pair reported as present on one side only —
 * a comparison of two contracts covered their bodies and nothing else.
 *
 * Order is what is left to pair on. It is the order the package lists its
 * parts in, so the nth header of one document answers to the nth header of the
 * other, and a document with more of them than the other leaves its surplus
 * unpaired rather than pairing a first-page header against a default one.
 */
export declare const pairFolioDocumentStories: (baseStories: readonly FolioDocumentStoryHandle[], revisedStories: readonly FolioDocumentStoryHandle[]) => FolioDocumentStoryPair[];
