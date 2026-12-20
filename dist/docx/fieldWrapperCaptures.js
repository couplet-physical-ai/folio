// src/docx/fieldWrapperCaptures.ts
import { panic } from "better-result";
import {
  isHyperlinkContent,
  isInlineSdtContent,
  isSimpleFieldContent,
  isSimpleFieldReadContent,
  isTrackedChangeWrapperChild
} from "./inlineWrapperContent.js";
import { preservedInlineCapture } from "./preservedRunContent.js";
import { serializeParagraph } from "./serializer/paragraphSerializer.js";
var writtenMarkup = (item) => {
  if (item.type === "mathEquation")
    return item.ommlXml;
  const written = serializeParagraph({ type: "paragraph", content: [item] });
  const open = "<w:p>";
  const close = "</w:p>";
  if (!written.startsWith(open) || !written.endsWith(close))
    return panic(`A lone ${item.type} must serialize as bare paragraph content`);
  return written.slice(open.length, -close.length);
};
var readInField = (item) => isSimpleFieldReadContent(item) || item.type === "commentRangeStart" || item.type === "commentRangeEnd";
var wrapperInField = (wrapper) => {
  let changed = false;
  const content = wrapper.content.map((item) => {
    if (item.type === "inlineWrapper") {
      const inner = wrapperInField(item);
      if (inner !== item)
        changed = true;
      return inner;
    }
    if (readInField(item)) {
      const next = normalizedItem(item);
      if (next !== item)
        changed = true;
      return next;
    }
    changed = true;
    return preservedInlineCapture(writtenMarkup(item));
  });
  return changed ? { ...wrapper, content } : wrapper;
};
var fieldItem = (item) => {
  if (item.type === "inlineWrapper")
    return wrapperInField(item);
  if (!readInField(item))
    return preservedInlineCapture(writtenMarkup(item));
  return withFieldWrapperCaptures([item]).at(0);
};
var fieldWithCaptures = (field) => {
  let changed = false;
  const content = field.content.map((item) => {
    const next = fieldItem(item);
    if (next === undefined || !isSimpleFieldContent(next))
      return panic("A field's content must stay field content");
    if (next !== item)
      changed = true;
    return next;
  });
  return changed ? { ...field, content } : field;
};
var withFieldWrapperCaptures = (content) => {
  let changed = false;
  const next = content.map((item) => {
    const normalized = normalizedItem(item);
    if (normalized !== item)
      changed = true;
    return normalized;
  });
  return changed ? next : content;
};
var normalizedItem = (item) => {
  switch (item.type) {
    case "simpleField":
      return fieldWithCaptures(item);
    case "hyperlink": {
      const children = withFieldWrapperCaptures(item.children);
      if (children === item.children)
        return item;
      const linked = children.filter(isHyperlinkContent);
      if (linked.length !== children.length)
        return panic("A link's children must stay link content");
      return { ...item, children: linked };
    }
    case "inlineWrapper": {
      const inner = withFieldWrapperCaptures(item.content);
      return inner === item.content ? item : { ...item, content: [...inner] };
    }
    case "insertion":
    case "deletion":
    case "moveFrom":
    case "moveTo": {
      const inner = withFieldWrapperCaptures(item.content);
      return inner === item.content ? item : { ...item, content: inner.filter(isTrackedChangeWrapperChild) };
    }
    case "inlineSdt": {
      const inner = withFieldWrapperCaptures(item.content);
      return inner === item.content ? item : { ...item, content: inner.filter(isInlineSdtContent) };
    }
    default:
      return item;
  }
};
export {
  withFieldWrapperCaptures
};
