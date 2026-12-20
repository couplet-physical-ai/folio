// src/docx/corePropertiesParser.ts
import {
  findChildByLocalName,
  findChildrenByLocalName,
  getAttribute,
  getChildElements,
  getTextContent,
  parseXmlDocument
} from "./xmlParser.js";
var STRING_PROPERTIES = [
  "title",
  "subject",
  "creator",
  "keywords",
  "description",
  "lastModifiedBy",
  "category"
];
var parseRevision = (value) => {
  if (!/^\d+$/u.test(value)) {
    return;
  }
  const revision = Number(value);
  return Number.isSafeInteger(revision) ? revision : undefined;
};
var parseDate = (value) => {
  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? undefined : new Date(timestamp);
};
var parseCoreProperties = (xml) => {
  if (!xml) {
    return;
  }
  const root = parseXmlDocument(xml);
  if (!root) {
    return;
  }
  const properties = {};
  let recognizedPropertyCount = 0;
  for (const property of STRING_PROPERTIES) {
    const element = findChildByLocalName(root, property);
    if (!element) {
      continue;
    }
    properties[property] = getTextContent(element);
    recognizedPropertyCount++;
  }
  const revisionElement = findChildByLocalName(root, "revision");
  if (revisionElement) {
    const revision = parseRevision(getTextContent(revisionElement));
    if (revision !== undefined) {
      properties.revision = revision;
      recognizedPropertyCount++;
    }
  }
  for (const property of ["created", "modified"]) {
    const element = findChildByLocalName(root, property);
    if (!element) {
      continue;
    }
    const date = parseDate(getTextContent(element));
    if (date !== undefined) {
      properties[property] = date;
      recognizedPropertyCount++;
    }
  }
  return recognizedPropertyCount > 0 ? properties : undefined;
};
var parseExtendedProperties = (xml) => {
  if (!xml) {
    return;
  }
  const root = parseXmlDocument(xml);
  if (!root) {
    return;
  }
  const properties = {};
  let count = 0;
  for (const [xmlName, propKey] of [
    ["Company", "company"],
    ["Manager", "manager"],
    ["Template", "template"]
  ]) {
    const element = findChildByLocalName(root, xmlName);
    if (!element)
      continue;
    properties[propKey] = getTextContent(element);
    count += 1;
  }
  return count > 0 ? properties : undefined;
};
var parseCustomProperties = (xml) => {
  if (!xml) {
    return;
  }
  const root = parseXmlDocument(xml);
  if (!root) {
    return;
  }
  const custom = new Map;
  for (const element of findChildrenByLocalName(root, "property")) {
    const name = getAttribute(element, null, "name");
    if (!name)
      continue;
    const valueElement = getChildElements(element).at(0);
    if (!valueElement)
      continue;
    custom.set(name, getTextContent(valueElement));
  }
  return custom.size > 0 ? Object.fromEntries(custom) : undefined;
};
export {
  parseCoreProperties,
  parseCustomProperties,
  parseExtendedProperties
};
