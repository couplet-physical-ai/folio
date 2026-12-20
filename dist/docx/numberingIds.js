// src/docx/numberingIds.ts
import { createNumericIdAllocator } from "./numericIdAllocator.js";
var numberingNumIdsTaken = (definitions) => [
  ...(definitions?.nums ?? []).map(({ numId }) => numId),
  ...definitions?.danglingNumIds ?? []
];
var NO_NUMBERING_IDS_IN_USE = {
  numIds: new Set,
  abstractNumIds: new Set
};
var createNumberingIdAllocator = (kind, existingIds) => {
  const allocator = createNumericIdAllocator({
    space: kind === "num" ? "numbering instance" : "abstract numbering",
    firstId: kind === "num" ? 1 : 0
  });
  allocator.reserve(existingIds);
  return allocator;
};
var mintNumberingId = ({
  kind,
  existingIds
}) => {
  return createNumberingIdAllocator(kind, existingIds).next();
};
export {
  NO_NUMBERING_IDS_IN_USE,
  createNumberingIdAllocator,
  mintNumberingId,
  numberingNumIdsTaken
};
