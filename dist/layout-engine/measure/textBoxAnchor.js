// src/layout-engine/measure/textBoxAnchor.ts
var TEXT_BOX_ANCHOR_BLOCK_ID = Symbol.for("stll.textBoxAnchorBlockId");
var readTextBoxAnchorBlockId = (block) => {
  const id = Reflect.get(block, TEXT_BOX_ANCHOR_BLOCK_ID);
  return typeof id === "string" || typeof id === "number" ? id : undefined;
};
var recordTextBoxAnchorBlockId = (block, anchorBlockId) => {
  Reflect.set(block, TEXT_BOX_ANCHOR_BLOCK_ID, anchorBlockId);
};
export {
  readTextBoxAnchorBlockId,
  recordTextBoxAnchorBlockId
};
