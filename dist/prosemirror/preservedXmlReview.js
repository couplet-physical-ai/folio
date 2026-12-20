// src/prosemirror/preservedXmlReview.ts
import { captureVerbatimXml } from "../docx/verbatimCapture.js";
import {
  cloneElement,
  getChildElements,
  getLocalName,
  OOXML_NAMESPACE_SCOPE,
  parseXml,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "../docx/xmlParser.js";
import { expectPreservedXmlAttrs, expectTrackedChangeMarkAttrs } from "./attrs/index.js";
var restoreDeletedText = (node) => {
  if (node.type !== "element")
    return node;
  const name = getLocalName(node.name);
  let target;
  if (name === "delText")
    target = "t";
  if (name === "delInstrText")
    target = "instrText";
  const renamed = target !== undefined && WORDPROCESSINGML_NAMESPACE_URIS.has(node.namespaceUri ?? "") ? node.name?.replace(/[^:]+$/u, target) : node.name;
  const elements = node.elements?.map(restoreDeletedText);
  if (renamed === node.name && elements?.every((child, index) => child === node.elements?.[index]) !== false)
    return node;
  return cloneElement(node, {
    ...renamed !== undefined && renamed !== node.name ? { name: renamed } : {},
    ...elements ? { elements } : {}
  });
};
var hasPendingDeletion = (marks) => marks.some((mark) => {
  if (mark.type.name === "deletion")
    return true;
  if (mark.type.name !== "insertion")
    return false;
  return expectTrackedChangeMarkAttrs(mark)._docxRevisionAncestors?.some((ancestor) => ancestor.type === "deletion" || ancestor.type === "moveFrom") ?? false;
});
var resolvedPreservedXmlAttrs = (node, marks) => {
  if (node.type.name !== "preservedXml" || !hasPendingDeletion(node.marks) || hasPendingDeletion(marks))
    return node.attrs;
  const attrs = expectPreservedXmlAttrs(node);
  const xml = getChildElements(parseXml(attrs.xml, OOXML_NAMESPACE_SCOPE)).map((element) => captureVerbatimXml(restoreDeletedText(element))).join("");
  return xml === attrs.xml ? node.attrs : { ...node.attrs, xml };
};
export {
  resolvedPreservedXmlAttrs
};
