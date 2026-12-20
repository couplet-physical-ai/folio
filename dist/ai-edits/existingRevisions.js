// src/ai-edits/existingRevisions.ts
import { getOwnedRevisionRanges } from "./read.js";
var EXISTING_REVISION_CONFLICT_MESSAGE = "The edit touches another author's pending revision.";
var createExistingRevisionGuard = ({
  doc,
  author
}) => {
  const revisions = getOwnedRevisionRanges(doc).filter((revision) => revision.author !== author);
  const intersects = (from, to) => revisions.some((revision) => revision.from < to && revision.to > from);
  const propertiesAt = (position) => revisions.some(({ from, to, type }) => from <= position && to > position && type !== "insertion" && type !== "deletion" && type !== "formatting");
  const paragraphMarkAt = (position) => position + (doc.nodeAt(position)?.nodeSize ?? 1) - 1;
  const endsItsContainer = (position) => {
    const at = doc.resolve(position);
    const index = at.index();
    return index > 0 && index === at.parent.childCount - 1 && at.parent.child(index - 1).type.name === "paragraph";
  };
  return (claim) => {
    switch (claim.type) {
      case "text":
      case "annotation":
        return intersects(claim.from, claim.to);
      case "split":
        return intersects(claim.from, claim.to) || propertiesAt(paragraphMarkAt(claim.block));
      case "rewriteBlock":
        return intersects(claim.block, claim.block + (doc.nodeAt(claim.block)?.nodeSize ?? 0));
      case "paragraphProperties":
        return propertiesAt(paragraphMarkAt(claim.block));
      case "deleteBlock":
        return intersects(claim.block, claim.end) || endsItsContainer(claim.block) && intersects(claim.block - 1, claim.block);
      case "merge":
        return intersects(claim.next - 1, claim.next) || claim.setsProperties && propertiesAt(paragraphMarkAt(claim.joinsNow ? claim.block : claim.next));
      case "insertion":
        return intersects(claim.at, claim.at);
      case "tableRemoval":
        return claim.ranges.some(({ from, to }) => intersects(from, to));
      case "tableStructure":
        return propertiesAt(claim.table) || claim.folded.some(({ from, to }) => intersects(from, to));
      case "unclaimed":
        return false;
    }
  };
};
export {
  EXISTING_REVISION_CONFLICT_MESSAGE,
  createExistingRevisionGuard
};
