// src/docx/nonVisualDrawingProps.ts
import { escapeXmlAttribute } from "@stll/docx-core";
import { getAttribute } from "./xmlParser.js";
var parseNonVisualDrawingNames = (element) => {
  if (!element) {
    return {};
  }
  const name = getAttribute(element, null, "name");
  const descr = getAttribute(element, null, "descr");
  const title = getAttribute(element, null, "title");
  return {
    ...name !== null && name !== "" ? { name } : {},
    ...descr !== null ? { alt: descr } : {},
    ...title !== null ? { title } : {}
  };
};
var serializeNonVisualDrawingNames = (names) => {
  const descr = names.alt === undefined ? "" : ` descr="${escapeXmlAttribute(names.alt)}"`;
  const title = names.title === undefined ? "" : ` title="${escapeXmlAttribute(names.title)}"`;
  return ` name="${escapeXmlAttribute(names.name ?? "")}"${descr}${title}`;
};
export {
  parseNonVisualDrawingNames,
  serializeNonVisualDrawingNames
};
