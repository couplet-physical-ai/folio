// src/docx/numericIdAllocator.ts
import { TaggedError } from "better-result";
import { MAX_REVISION_ID } from "@stll/docx-core/model";
var OoxmlIdSpaceExhaustedErrorBase = TaggedError("OoxmlIdSpaceExhaustedError");

class OoxmlIdSpaceExhaustedError extends OoxmlIdSpaceExhaustedErrorBase {
}
var createNumericIdAllocator = ({
  space,
  firstId
}) => {
  const reserved = new Set;
  let nextId = firstId;
  return {
    reserve: (ids) => {
      let max = -1;
      for (const id of ids) {
        if (!Number.isInteger(id) || id < firstId || id > MAX_REVISION_ID)
          continue;
        reserved.add(id);
        max = Math.max(max, id);
      }
      if (max >= nextId)
        nextId = max === MAX_REVISION_ID ? firstId : max + 1;
    },
    next: () => {
      if (reserved.size >= MAX_REVISION_ID - firstId + 1) {
        throw new OoxmlIdSpaceExhaustedError({
          message: `OOXML ${space} id space is exhausted`,
          space
        });
      }
      while (reserved.has(nextId))
        nextId = nextId === MAX_REVISION_ID ? firstId : nextId + 1;
      const id = nextId;
      reserved.add(id);
      nextId = id === MAX_REVISION_ID ? firstId : id + 1;
      return id;
    }
  };
};
export {
  createNumericIdAllocator
};
