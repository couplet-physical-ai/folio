// src/utils/paragraphFrame.ts
var paragraphFrames = new WeakMap;
var paragraphFrameTextBoxes = new WeakSet;
var setParagraphFrame = (block, frame) => {
  paragraphFrames.set(block, frame);
};
var getParagraphFrame = (block) => paragraphFrames.get(block);
var markParagraphFrameTextBox = (block) => {
  paragraphFrameTextBoxes.add(block);
};
var isParagraphFrameTextBox = (block) => paragraphFrameTextBoxes.has(block);
export {
  getParagraphFrame,
  isParagraphFrameTextBox,
  markParagraphFrameTextBox,
  setParagraphFrame
};
