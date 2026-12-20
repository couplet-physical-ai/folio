// src/docx/splitRevisionPieces.ts
import {
  parseSplitResolutionPiece
} from "./reviewResolutionProvenance.js";
var splitPieces = new WeakMap;
var tagSplitPiece = (node, record) => {
  const split = parseSplitResolutionPiece(node);
  if (split !== undefined)
    splitPieces.set(record, split);
};
export {
  splitPieces,
  tagSplitPiece
};
