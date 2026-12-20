// src/ai-edits/referenceClassification.ts
import { panic } from "better-result";
var REFERENCE_DISPOSITIONS = {
  sourceDefined: "sourceDefined",
  destinationCollision: "destinationCollision",
  unknown: "unknown"
};
var classifyReferenceSpace = ({
  id,
  sourceDefines,
  destinationDefines
}) => {
  if (sourceDefines(id))
    return REFERENCE_DISPOSITIONS.sourceDefined;
  return destinationDefines(id) ? REFERENCE_DISPOSITIONS.destinationCollision : REFERENCE_DISPOSITIONS.unknown;
};
var classifyResourceReference = (reference) => {
  switch (reference.kind) {
    case "style":
      return classifyReferenceSpace(reference);
    case "numbering":
      return classifyReferenceSpace(reference);
    default: {
      const unhandled = reference;
      return panic("Unhandled resource reference kind", {
        reference: unhandled
      });
    }
  }
};
export {
  classifyResourceReference
};
