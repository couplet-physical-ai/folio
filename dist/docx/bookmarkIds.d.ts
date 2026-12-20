import type { Node } from "prosemirror-model";
export declare const reserveBookmarkIds: (ids: Iterable<number>) => void;
export declare const mintBookmarkId: () => number;
export declare const createBookmarkIdAllocator: (existingIds: Iterable<number>) => {
    reserve: (ids: Iterable<number>) => void;
    next: () => number;
};
export declare const reserveProseBookmarkIds: (doc: Node) => void;
