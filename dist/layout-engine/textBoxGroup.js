// src/layout-engine/textBoxGroup.ts
var textBoxGroupIds = new WeakMap;
var setTextBoxGroupId = (textBox, groupId) => {
  textBoxGroupIds.set(textBox, groupId);
};
var getTextBoxGroupId = (textBox) => textBoxGroupIds.get(textBox);
export {
  getTextBoxGroupId,
  setTextBoxGroupId
};
