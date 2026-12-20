// src/docx/serializer/xmlUtils.ts
import { getLocalName, parseXml } from "../xmlParser.js";
function intAttr(value) {
  if (value == null || !Number.isFinite(value)) {
    return "0";
  }
  return String(Math.round(value));
}
function isSingleWellFormedElement(xml, expectedLocalName) {
  const trimmed = xml.trim();
  if (!trimmed) {
    return false;
  }
  let parsed;
  try {
    parsed = parseXml(trimmed);
  } catch {
    return false;
  }
  const roots = (parsed.elements ?? []).filter((element) => element.type === "element");
  if (roots.length !== 1) {
    return false;
  }
  const root = roots[0];
  return root?.name !== undefined && getLocalName(root.name) === expectedLocalName;
}
export {
  intAttr,
  isSingleWellFormedElement
};
