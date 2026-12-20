// src/ai-edits/finalSectionReview.ts
import { sectionReferenceHistory } from "../docx/sectionReferenceHistory.js";
import { canonicalJson } from "../utils/canonicalJson.js";
var stagedFinalSectionProperties = ({
  target,
  previous,
  revision,
  author
}) => {
  if (canonicalJson(target) === canonicalJson(previous))
    return null;
  const previousReferences = sectionReferenceHistory({ previous, target });
  return {
    ...target,
    propertyChanges: [
      {
        type: "sectionPropertyChange",
        info: { id: revision.idSeed, author, date: revision.date },
        previousProperties: previous,
        ...previousReferences !== undefined && { previousReferences },
        currentProperties: target
      }
    ]
  };
};
export {
  stagedFinalSectionProperties
};
