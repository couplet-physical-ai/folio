// src/docx/bookmarkIds.ts
import { createNumericIdAllocator } from "./numericIdAllocator.js";
var allocator;
var getAllocator = () => allocator ??= createNumericIdAllocator({ space: "bookmark", firstId: 0 });
var reserveBookmarkIds = (ids) => getAllocator().reserve(ids);
var mintBookmarkId = () => getAllocator().next();
var createBookmarkIdAllocator = (existingIds) => {
  const scopedAllocator = createNumericIdAllocator({
    space: "bookmark",
    firstId: 0
  });
  scopedAllocator.reserve(existingIds);
  return scopedAllocator;
};
var reserveProseBookmarkIds = (doc) => {
  const ids = [];
  doc.descendants((node) => {
    const bookmarks = node.attrs["bookmarks"];
    if (Array.isArray(bookmarks)) {
      for (const bookmark of bookmarks) {
        if (typeof bookmark === "object" && bookmark !== null && "id" in bookmark && typeof bookmark.id === "number")
          ids.push(bookmark.id);
      }
    }
    if (node.type.name === "bookmarkBoundary" || node.type.name === "blockBookmarkBoundary") {
      const id = node.attrs["id"];
      if (typeof id === "number")
        ids.push(id);
    }
  });
  reserveBookmarkIds(ids);
};
export {
  createBookmarkIdAllocator,
  mintBookmarkId,
  reserveBookmarkIds,
  reserveProseBookmarkIds
};
