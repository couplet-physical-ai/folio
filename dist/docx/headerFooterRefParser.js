// src/docx/headerFooterRefParser.ts
import { PARSE_WARNING_CODES } from "@stll/docx-core/model";
import { findChildren, getAttribute } from "./xmlParser.js";
function parseHeaderFooterType(typeAttr, context) {
  switch (typeAttr) {
    case "first":
      return "first";
    case "even":
      return "even";
    case "default":
    case null:
      return "default";
    default:
      context?.warn({
        code: PARSE_WARNING_CODES.headerFooterTypeOutsideEnum,
        value: typeAttr,
        element: "w:type"
      });
      return "default";
  }
}
function parseHeaderFooterReference(element, context) {
  const rId = getAttribute(element, "r", "id");
  if (rId === null || rId.length === 0) {
    return null;
  }
  return {
    type: parseHeaderFooterType(getAttribute(element, "w", "type"), context?.scoped({ at: `r:id "${rId}"` })),
    rId
  };
}
function parseHeaderReference(element, context) {
  return parseHeaderFooterReference(element, context);
}
function parseFooterReference(element, context) {
  return parseHeaderFooterReference(element, context);
}
function parseHeaderReferences(sectPr) {
  const refs = [];
  const headerRefElements = findChildren(sectPr, "w", "headerReference");
  for (const el of headerRefElements) {
    const ref = parseHeaderReference(el);
    if (ref) {
      refs.push(ref);
    }
  }
  return refs;
}
function parseFooterReferences(sectPr) {
  const refs = [];
  const footerRefElements = findChildren(sectPr, "w", "footerReference");
  for (const el of footerRefElements) {
    const ref = parseFooterReference(el);
    if (ref) {
      refs.push(ref);
    }
  }
  return refs;
}
export {
  parseFooterReference,
  parseFooterReferences,
  parseHeaderFooterType,
  parseHeaderReference,
  parseHeaderReferences
};
