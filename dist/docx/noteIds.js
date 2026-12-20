// src/docx/noteIds.ts
import { createNumericIdAllocator } from "./numericIdAllocator.js";
var mintEndnoteId = (existingIds) => {
  const allocator = createNumericIdAllocator({ space: "endnote", firstId: 1 });
  allocator.reserve(existingIds);
  return allocator.next();
};
export {
  mintEndnoteId
};
