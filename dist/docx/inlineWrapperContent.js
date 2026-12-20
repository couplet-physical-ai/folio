// src/docx/inlineWrapperContent.ts
import { panic } from "better-result";
var TRACKED_CHANGE_WRAPPER_CONTENT = {
  inlineWrapper: true,
  bookmarkEnd: true,
  bookmarkStart: true,
  complexField: true,
  deletion: true,
  hyperlink: true,
  inlineSdt: true,
  insertion: true,
  mathEquation: true,
  moveFrom: true,
  moveTo: true,
  preservedInline: true,
  run: true,
  simpleField: true,
  commentRangeEnd: true,
  commentRangeStart: true,
  commentReference: true,
  moveFromRangeEnd: true,
  moveFromRangeStart: true,
  moveToRangeEnd: true,
  moveToRangeStart: true
};
var INLINE_SDT_CONTENT = {
  inlineWrapper: true,
  bookmarkEnd: true,
  bookmarkStart: true,
  complexField: true,
  deletion: true,
  hyperlink: true,
  inlineSdt: true,
  insertion: true,
  mathEquation: true,
  moveFrom: true,
  moveTo: true,
  preservedInline: true,
  run: true,
  simpleField: true,
  commentRangeEnd: true,
  commentRangeStart: true,
  commentReference: true,
  moveFromRangeEnd: true,
  moveFromRangeStart: true,
  moveToRangeEnd: true,
  moveToRangeStart: true
};
var HYPERLINK_CONTENT = {
  bookmarkEnd: true,
  bookmarkStart: true,
  commentRangeEnd: true,
  commentRangeStart: true,
  commentReference: true,
  inlineWrapper: true,
  preservedInline: true,
  run: true,
  complexField: true,
  deletion: false,
  hyperlink: false,
  inlineSdt: false,
  insertion: false,
  mathEquation: false,
  moveFrom: false,
  moveFromRangeEnd: true,
  moveFromRangeStart: true,
  moveTo: false,
  moveToRangeEnd: true,
  moveToRangeStart: true,
  simpleField: false
};
var SIMPLE_FIELD_READ_CONTENT = {
  hyperlink: true,
  inlineWrapper: true,
  preservedInline: true,
  run: true,
  bookmarkEnd: false,
  bookmarkStart: false,
  commentRangeEnd: false,
  commentRangeStart: false,
  commentReference: false,
  complexField: false,
  deletion: true,
  inlineSdt: false,
  insertion: true,
  mathEquation: false,
  moveFrom: true,
  moveFromRangeEnd: false,
  moveFromRangeStart: false,
  moveTo: true,
  moveToRangeEnd: false,
  moveToRangeStart: false,
  simpleField: false
};
var EVERY_PARAGRAPH_CONTENT_IS_TRACKED_CHILD = true;
var isTrackedChangeWrapperChild = (content) => TRACKED_CHANGE_WRAPPER_CONTENT[content.type];
var isInlineSdtContent = (content) => INLINE_SDT_CONTENT[content.type];
var isHyperlinkContent = (content) => HYPERLINK_CONTENT[content.type];
var isSimpleFieldContent = (content) => TRACKED_CHANGE_WRAPPER_CONTENT[content.type];
var isSimpleFieldReadContent = (content) => SIMPLE_FIELD_READ_CONTENT[content.type];
var holdsUnlinkableContent = (item) => item.type === "inlineWrapper" && item.content.some((child) => !isHyperlinkContent(child) || holdsUnlinkableContent(child));
var asFieldContent = (content) => {
  const admitted = content.filter(isSimpleFieldContent);
  if (admitted.length !== content.length)
    panic("A field's linked pieces must stay field content");
  return admitted;
};
var linkedPieces = (link, content) => {
  const pieces = [];
  let linked = [];
  const flush = () => {
    if (linked.length === 0)
      return;
    pieces.push({ ...link, children: linked });
    linked = [];
  };
  for (const item of content) {
    if (isHyperlinkContent(item) && !holdsUnlinkableContent(item)) {
      linked.push(item);
      continue;
    }
    flush();
    switch (item.type) {
      case "inlineWrapper":
        pieces.push({ ...item, content: linkedPieces(link, item.content) });
        break;
      case "insertion":
      case "deletion":
      case "moveFrom":
      case "moveTo":
        pieces.push({
          ...item,
          content: linkedPieces(link, item.content).filter(isTrackedChangeWrapperChild)
        });
        break;
      case "inlineSdt":
        pieces.push({
          ...item,
          content: linkedPieces(link, item.content).filter(isInlineSdtContent)
        });
        break;
      case "simpleField":
        pieces.push({
          ...item,
          content: asFieldContent(linkedPieces(link, item.content))
        });
        break;
      default:
        pieces.push(item);
    }
  }
  flush();
  return pieces;
};
var withLinkedPiecesInWrappers = (content) => {
  let changed = false;
  const next = [];
  for (const item of content) {
    const normalized = linkedPiecesOf(item);
    if (normalized.length !== 1 || normalized[0] !== item)
      changed = true;
    next.push(...normalized);
  }
  return changed ? next : content;
};
var linkedPiecesOf = (item) => {
  switch (item.type) {
    case "hyperlink":
      if (!item.children.some(holdsUnlinkableContent))
        return [item];
      return withLinkedPiecesInWrappers(linkedPieces(item, item.children));
    case "inlineWrapper": {
      const content = withLinkedPiecesInWrappers(item.content);
      return content === item.content ? [item] : [{ ...item, content: [...content] }];
    }
    case "insertion":
    case "deletion":
    case "moveFrom":
    case "moveTo": {
      const content = withLinkedPiecesInWrappers(item.content);
      return content === item.content ? [item] : [{ ...item, content: content.filter(isTrackedChangeWrapperChild) }];
    }
    case "inlineSdt": {
      const content = withLinkedPiecesInWrappers(item.content);
      return content === item.content ? [item] : [{ ...item, content: content.filter(isInlineSdtContent) }];
    }
    case "simpleField": {
      const content = withLinkedPiecesInWrappers(item.content);
      return content === item.content ? [item] : [{ ...item, content: asFieldContent(content) }];
    }
    default:
      return [item];
  }
};
export {
  EVERY_PARAGRAPH_CONTENT_IS_TRACKED_CHILD,
  HYPERLINK_CONTENT,
  INLINE_SDT_CONTENT,
  SIMPLE_FIELD_READ_CONTENT,
  TRACKED_CHANGE_WRAPPER_CONTENT,
  holdsUnlinkableContent,
  isHyperlinkContent,
  isInlineSdtContent,
  isSimpleFieldContent,
  isSimpleFieldReadContent,
  isTrackedChangeWrapperChild,
  withLinkedPiecesInWrappers
};
