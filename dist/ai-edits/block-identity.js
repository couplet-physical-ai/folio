// src/ai-edits/block-identity.ts
import { getFolioParaIdFromBlockId } from "../types/block-id.js";
var IDENTITY_BLOCK_ATTRS = new Set([
  "paraId",
  "textId",
  "_preservedAttributes",
  "bookmarks",
  "renderedPageBreakBefore"
]);
var folioAIBlockIdStability = ({
  id,
  idStability
}) => idStability ?? (getFolioParaIdFromBlockId(id) === null ? "positional" : "stable");
var persistedBlock = (block) => {
  const persisted = { ...block };
  delete persisted.idStability;
  return persisted;
};
var stripBlockIdentityAttrs = (attrs) => {
  const next = {};
  for (const [key, value] of Object.entries(attrs)) {
    next[key] = IDENTITY_BLOCK_ATTRS.has(key) ? null : value;
  }
  return next;
};
export {
  folioAIBlockIdStability,
  persistedBlock,
  stripBlockIdentityAttrs
};
