// src/docx/selectedXmlIdentityScan.ts
import { scanStreamingXmlElements } from "@stll/docx-core/xml";
import {
  getLocalName,
  getNamespaceUri,
  NAMESPACES,
  selectAlternateContentBranch
} from "./xmlParser.js";
var isCompatibilityElement = (element, name) => getNamespaceUri(element) === NAMESPACES.mc && getLocalName(element.name) === name;
var scanSelectedStreamingXmlElements = (xml, visitor) => {
  if (!xml.includes("AlternateContent"))
    return scanStreamingXmlElements(xml, visitor);
  const alternatives = new Map;
  const positions = new WeakMap;
  const scanned = scanStreamingXmlElements(xml, ({ element, parent, nameEnd }) => {
    positions.set(element, nameEnd);
    if (isCompatibilityElement(element, "AlternateContent")) {
      element.elements = [];
      alternatives.set(nameEnd, element);
    }
    if (!parent || !isCompatibilityElement(parent, "AlternateContent"))
      return;
    parent.elements?.push(element);
  });
  if (scanned.status === "unsupported")
    return scanned;
  const selectedPositions = new Map;
  for (const [position, alternative] of alternatives) {
    const selected = selectAlternateContentBranch(alternative);
    selectedPositions.set(position, selected === undefined ? undefined : positions.get(selected));
  }
  const active = new WeakMap;
  return scanStreamingXmlElements(xml, (entry) => {
    const { element, parent, nameEnd } = entry;
    positions.set(element, nameEnd);
    let included = parent === undefined || active.get(parent) === true;
    if (parent && isCompatibilityElement(parent, "AlternateContent")) {
      included &&= nameEnd === selectedPositions.get(positions.get(parent) ?? -1);
    }
    active.set(element, included);
    if (included)
      visitor(entry);
  });
};
export {
  scanSelectedStreamingXmlElements
};
