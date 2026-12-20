// src/docx/conformance.ts
import { DOCX_CONFORMANCE_CLASSES } from "@stll/docx-core/model";
import { sliceText } from "../utils/sliceText.js";
import {
  getLocalName,
  getNamespacePrefix,
  parseXmlDocument
} from "./xmlParser.js";
var STRICT_MAIN_NAMESPACE = "http://purl.oclc.org/ooxml/wordprocessingml/main";
var TRANSITIONAL_MAIN_NAMESPACE = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
var ROOT_START_TAG_SCAN_LIMIT = 64 * 1024;
var XML_WHITESPACE = /\s/u;
function scanRootStartTag(scanTarget) {
  const length = scanTarget.length;
  let index = 0;
  for (;; ) {
    if (index >= length) {
      return;
    }
    const character = scanTarget[index];
    if (character === "\uFEFF" || XML_WHITESPACE.test(character ?? "")) {
      index += 1;
      continue;
    }
    if (scanTarget.startsWith("<?", index)) {
      const closeIndex = scanTarget.indexOf("?>", index + 2);
      if (closeIndex === -1) {
        return;
      }
      index = closeIndex + 2;
      continue;
    }
    if (scanTarget.startsWith("<!--", index)) {
      const closeIndex = scanTarget.indexOf("-->", index + 4);
      if (closeIndex === -1) {
        return;
      }
      index = closeIndex + 3;
      continue;
    }
    break;
  }
  if (scanTarget[index] !== "<") {
    return;
  }
  const nameStart = index + 1;
  const firstNameChar = scanTarget[nameStart];
  if (firstNameChar === undefined || firstNameChar === "/" || firstNameChar === ">" || XML_WHITESPACE.test(firstNameChar)) {
    return;
  }
  let quote;
  for (let cursor = nameStart;cursor < length; cursor++) {
    const character = scanTarget[cursor];
    if (quote) {
      if (character === quote) {
        quote = undefined;
      }
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
      continue;
    }
    if (character === ">") {
      return scanTarget.slice(index, cursor + 1);
    }
  }
  return;
}
var detectDocxConformanceClass = (documentXml) => {
  if (documentXml === null) {
    return DOCX_CONFORMANCE_CLASSES.UNKNOWN;
  }
  const scanTarget = documentXml.length <= ROOT_START_TAG_SCAN_LIMIT ? documentXml : sliceText({
    text: documentXml,
    units: "codeUnits",
    end: ROOT_START_TAG_SCAN_LIMIT
  });
  const rootStartTag = scanRootStartTag(scanTarget);
  const fastRoot = rootStartTag === undefined ? null : parseXmlDocument(rootStartTag.endsWith("/>") ? rootStartTag : `${rootStartTag.slice(0, -1)}/>`);
  const root = fastRoot ?? parseXmlDocument(documentXml);
  return detectDocxConformanceClassFromRoot(root);
};
var detectDocxConformanceClassFromRoot = (root) => {
  if (root === null || getLocalName(root.name ?? "") !== "document") {
    return DOCX_CONFORMANCE_CLASSES.UNKNOWN;
  }
  const prefix = getNamespacePrefix(root.name ?? "");
  const namespaceAttribute = prefix === null ? "xmlns" : `xmlns:${prefix}`;
  const namespace = root.attributes?.[namespaceAttribute];
  if (namespace === STRICT_MAIN_NAMESPACE) {
    return DOCX_CONFORMANCE_CLASSES.STRICT;
  }
  if (namespace === TRANSITIONAL_MAIN_NAMESPACE) {
    return DOCX_CONFORMANCE_CLASSES.TRANSITIONAL;
  }
  return DOCX_CONFORMANCE_CLASSES.UNKNOWN;
};
export {
  detectDocxConformanceClass
};
