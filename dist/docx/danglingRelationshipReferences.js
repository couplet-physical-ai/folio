// src/docx/danglingRelationshipReferences.ts
import { resolveRelationshipId } from "./relsParser.js";
var countDanglingRelationshipReferences = ({
  content,
  relationships
}) => {
  const counts = { drawings: 0, hyperlinks: 0 };
  const isDangling = (rId) => resolveRelationshipId(relationships, rId).status === "dangling";
  const visitBlocks = (blocks) => {
    for (const block of blocks) {
      if (block.type === "table") {
        for (const row of block.rows) {
          for (const cell of row.cells) {
            visitBlocks(cell.content);
          }
        }
        continue;
      }
      if (block.type !== "paragraph") {
        continue;
      }
      for (const item of block.content) {
        if (item.type === "hyperlink") {
          if (isDangling(item.rId)) {
            counts.hyperlinks += 1;
          }
          continue;
        }
        if (item.type !== "run") {
          continue;
        }
        for (const child of item.content) {
          if (child.type === "drawing" && isDangling(child.image.rId)) {
            counts.drawings += 1;
          }
        }
      }
    }
  };
  visitBlocks(content);
  return counts;
};
export {
  countDanglingRelationshipReferences
};
