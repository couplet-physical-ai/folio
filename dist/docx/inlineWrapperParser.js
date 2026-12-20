// src/docx/inlineWrapperParser.ts
import { BIDI_CONTROLS } from "@stll/docx-core/model";
import { captureVerbatimXml } from "./verbatimCapture.js";
import { findChild, getAttribute } from "./xmlParser.js";
var INLINE_WRAPPER_ELEMENTS = [
  "bdo",
  "dir",
  "smartTag",
  "customXml"
];
var bidiWrapper = (node, control, content) => {
  const wrapper = {
    type: "inlineWrapper",
    kind: "bidi",
    control,
    content
  };
  const direction = getAttribute(node, "w", "val");
  if (direction === "ltr" || direction === "rtl") {
    wrapper.direction = direction;
  }
  return wrapper;
};
var taggedWrapper = (node, kind, content) => {
  const wrapper = {
    type: "inlineWrapper",
    kind,
    element: getAttribute(node, "w", "element") ?? "",
    content
  };
  const uri = getAttribute(node, "w", "uri");
  if (uri !== null) {
    wrapper.uri = uri;
  }
  const properties = findChild(node, "w", kind === "smartTag" ? "smartTagPr" : "customXmlPr");
  if (properties) {
    wrapper.propertiesXml = captureVerbatimXml(properties);
  }
  return wrapper;
};
var inlineWrapperOf = (element, node, content) => {
  switch (element) {
    case "bdo":
      return bidiWrapper(node, BIDI_CONTROLS.override, content);
    case "dir":
      return bidiWrapper(node, BIDI_CONTROLS.embedding, content);
    case "smartTag":
      return taggedWrapper(node, "smartTag", content);
    case "customXml":
      return taggedWrapper(node, "customXml", content);
    default: {
      const unread = element;
      return unread;
    }
  }
};
export {
  INLINE_WRAPPER_ELEMENTS,
  inlineWrapperOf
};
