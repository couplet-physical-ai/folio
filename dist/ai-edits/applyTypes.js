// src/ai-edits/applyTypes.ts
var SUGGESTED_SUPPORTED_OPERATION_TYPES = new Set([
  "replaceInBlock",
  "replaceRange",
  "formatRange",
  "setBlockParagraphProperties",
  "replaceBlock",
  "deleteBlock",
  "insertAfterBlock",
  "insertBeforeBlock",
  "insertSignatureTable",
  "insertTableRow",
  "deleteTableRow",
  "insertTableColumn",
  "deleteTableColumn"
]);
export {
  SUGGESTED_SUPPORTED_OPERATION_TYPES
};
