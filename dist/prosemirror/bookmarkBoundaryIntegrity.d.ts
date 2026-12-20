export type BookmarkBoundaryOccurrence = {
    id: number;
    type: "start" | "end";
    position: number;
};
export declare const findInvalidBookmarkBoundaryIds: (occurrences: readonly BookmarkBoundaryOccurrence[], reservedIds?: ReadonlySet<number>) => ReadonlySet<number>;
