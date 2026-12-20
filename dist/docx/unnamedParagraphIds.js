// src/docx/unnamedParagraphIds.ts
var slotParagraphIds = new WeakMap;
var markSlotParagraphId = (element, id) => {
  slotParagraphIds.set(element, id);
};
var positionalParagraphIds = new WeakMap;
var readUnnamedParagraphId = (paragraph, element) => {
  const id = slotParagraphIds.get(element);
  if (id !== undefined)
    positionalParagraphIds.set(paragraph, id);
};
var copyPositionalParagraphId = (target, source) => {
  const id = positionalParagraphIds.get(source);
  if (id !== undefined)
    positionalParagraphIds.set(target, id);
};
var prosePositionalParagraphIds = new WeakMap;
var linkProsePositionalParagraphId = (node, paragraph) => {
  const id = positionalParagraphIds.get(paragraph);
  if (id !== undefined)
    prosePositionalParagraphIds.set(node, id);
};
var copyProsePositionalParagraphId = (target, source) => {
  const id = prosePositionalParagraphIds.get(source);
  if (id !== undefined)
    prosePositionalParagraphIds.set(target, id);
};
var prosePositionalParagraphId = (node) => prosePositionalParagraphIds.get(node);
export {
  copyPositionalParagraphId,
  copyProsePositionalParagraphId,
  linkProsePositionalParagraphId,
  markSlotParagraphId,
  prosePositionalParagraphId,
  readUnnamedParagraphId
};
