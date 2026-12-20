// src/docx/preservedRunContent.ts
import { sliceText } from "../utils/sliceText.js";
import { captureVerbatimXml } from "./verbatimCapture.js";
import {
  findChildrenByLocalName,
  getChildElements,
  getLocalName,
  getTextContent
} from "./xmlParser.js";
var VISIBLE_TEXT_CHILDREN = new Map([
  ["ruby", ["rubyBase"]]
]);
var MAX_PRESERVED_TEXT_LENGTH = 1e5;
var collectTextContent = (element, into) => {
  for (const child of getChildElements(element)) {
    if (getLocalName(child.name) === "t" || getLocalName(child.name) === "delText") {
      into.push(getTextContent(child));
      continue;
    }
    collectTextContent(child, into);
  }
};
var preservedRunChildText = (element) => {
  const sources = VISIBLE_TEXT_CHILDREN.get(getLocalName(element.name));
  if (sources === undefined) {
    return "";
  }
  const parts = [];
  for (const localName of sources) {
    for (const source of findChildrenByLocalName(element, localName)) {
      collectTextContent(source, parts);
    }
  }
  return sliceText({
    text: parts.join(""),
    units: "codeUnits",
    end: MAX_PRESERVED_TEXT_LENGTH
  });
};
var preserveRunChild = (element) => ({
  type: "preservedXml",
  xml: captureVerbatimXml(element),
  text: preservedRunChildText(element)
});
var VISIBLE_TEXT_INLINE_CHILDREN = new Set([
  "customXml",
  "fldSimple",
  "hyperlink",
  "sdt",
  "smartTag"
]);
var preservedInlineCapture = (xml) => ({
  type: "preservedInline",
  xml,
  text: ""
});
var preserveInlineChild = (element) => {
  const parts = [];
  if (VISIBLE_TEXT_INLINE_CHILDREN.has(getLocalName(element.name))) {
    collectTextContent(element, parts);
  }
  return {
    type: "preservedInline",
    xml: captureVerbatimXml(element),
    text: sliceText({
      text: parts.join(""),
      units: "codeUnits",
      end: MAX_PRESERVED_TEXT_LENGTH
    })
  };
};
var LOOSE_FIELD_MARKUP = {
  fieldChar: "fldChar",
  instrText: "instrText"
};
var withLooseFieldMarkupPreserved = (run, runElement) => {
  const children = getChildElements(runElement);
  const captured = new Map(Object.entries(LOOSE_FIELD_MARKUP).map(([type, localName]) => [
    type,
    children.filter((child) => getLocalName(child.name) === localName).map(preserveRunChild)
  ]));
  if ([...captured.values()].every((list) => list.length === 0)) {
    return run;
  }
  const next = new Map;
  const content = run.content.map((item) => {
    const list = captured.get(item.type);
    if (list === undefined) {
      return item;
    }
    const index = next.get(item.type) ?? 0;
    next.set(item.type, index + 1);
    return list[index] ?? item;
  });
  return { ...run, content };
};
export {
  preserveInlineChild,
  preserveRunChild,
  preservedInlineCapture,
  preservedRunChildText,
  withLooseFieldMarkupPreserved
};
