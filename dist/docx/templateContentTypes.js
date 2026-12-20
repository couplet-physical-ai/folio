// src/docx/templateContentTypes.ts
import { OOXML_NS } from "@stll/docx-core/xml/namespaces";
import { replaceContentTypePart } from "./contentTypeRegistry.js";
import { resolvePackageRelationshipTarget } from "./packageParts.js";
import {
  getAttribute,
  getChildElements,
  getLocalName,
  getNamespaceUri,
  parseXmlDocument
} from "./xmlParser.js";
var WORDPROCESSINGML_CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml";
var TEMPLATE_MAIN_TYPES = new Map([
  [
    `${WORDPROCESSINGML_CONTENT_TYPE}.template.main+xml`,
    `${WORDPROCESSINGML_CONTENT_TYPE}.document.main+xml`
  ],
  [
    "application/vnd.ms-word.template.macroEnabledTemplate.main+xml",
    "application/vnd.ms-word.document.macroEnabled.main+xml"
  ]
]);
var documentContentTypes = (xml, partName) => {
  const path = resolvePackageRelationshipTarget(partName, "_rels/.rels");
  const root = parseXmlDocument(xml);
  if (path === undefined || root === null || getLocalName(root.name) !== "Types" || getNamespaceUri(root) !== OOXML_NS.ct) {
    return xml;
  }
  const extension = path.slice(path.lastIndexOf(".") + 1);
  let byDefault = null;
  let byOverride = null;
  for (const element of getChildElements(root)) {
    if (getNamespaceUri(element) !== OOXML_NS.ct)
      continue;
    const type = getAttribute(element, null, "ContentType");
    const kind = getLocalName(element.name);
    const name = getAttribute(element, null, "PartName");
    if (kind === "Override" && name !== null && resolvePackageRelationshipTarget(name, "_rels/.rels")?.toLowerCase() === path.toLowerCase()) {
      byOverride = type;
    } else if (kind === "Default" && getAttribute(element, null, "Extension")?.toLowerCase() === extension.toLowerCase()) {
      byDefault = type;
    }
  }
  const contentType = TEMPLATE_MAIN_TYPES.get(byOverride ?? byDefault ?? "");
  return contentType === undefined ? xml : replaceContentTypePart(xml, { partName, contentType });
};
export {
  TEMPLATE_MAIN_TYPES,
  documentContentTypes
};
