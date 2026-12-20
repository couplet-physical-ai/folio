import type { NumberingDefinitions } from "../types/document.js";
/**
 * Every `w:numId` `definitions` holds: the instances it defines and the ids a
 * paragraph or style names without a definition, which a new list never takes.
 */
export declare const numberingNumIdsTaken: (definitions: NumberingDefinitions | null | undefined) => number[];
type NumberingKind = "num" | "abstract";
/**
 * Numbering ids (`w:num`, `w:abstractNum`) defined outside the numbering a
 * caller allocates against: the lists the package's other stories define. The
 * ids are package-wide, so a list minted in one story takes none of them.
 */
export type NumberingIdsInUse = {
    numIds: ReadonlySet<number>;
    abstractNumIds: ReadonlySet<number>;
};
export declare const NO_NUMBERING_IDS_IN_USE: NumberingIdsInUse;
type MintNumberingIdOptions = {
    kind: NumberingKind;
    existingIds: Iterable<number>;
};
/** Independent offline packages can allocate deterministically without retaining realm state. */
export declare const createNumberingIdAllocator: (kind: NumberingKind, existingIds: Iterable<number>) => {
    reserve: (ids: Iterable<number>) => void;
    next: () => number;
};
export declare const mintNumberingId: ({ kind, existingIds, }: MintNumberingIdOptions) => number;
export {};
