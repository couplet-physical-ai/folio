// src/docx/contentTypeRegistry.ts
import { panic } from "better-result";
import { escapeXmlAttribute } from "@stll/docx-core";
import {
  getXmlSourceRange,
  parseStreamingXmlWithSourceRanges
} from "@stll/docx-core/xml";
import { OOXML_NS } from "@stll/docx-core/xml/namespaces";
import { resolvePackageRelationshipTarget } from "./packageParts.js";
import { spliceXml } from "./selectiveXmlPatch.js";
import {
  getAttribute,
  getChildElements,
  getLocalName,
  getNamespacePrefix,
  getNamespaceUri,
  parseXmlDocument
} from "./xmlParser.js";
import { appendToXmlRoot } from "./xmlRootInsertion.js";
var readContentTypes = (xml) => {
  const root = parseXmlDocument(xml);
  if (root?.name === undefined || getLocalName(root.name) !== "Types" || getNamespaceUri(root) !== OOXML_NS.ct)
    return panic("The package content-type registry must have a valid Types root.");
  const overrides = new Map;
  const defaults = new Map;
  for (const element of root.elements ?? []) {
    if (getNamespaceUri(element) !== OOXML_NS.ct)
      continue;
    const type = getAttribute(element, null, "ContentType");
    if (type === null)
      continue;
    if (getLocalName(element.name) === "Override") {
      const name = getAttribute(element, null, "PartName");
      const path = name === null ? undefined : resolvePackageRelationshipTarget(name, "_rels/.rels");
      if (path !== undefined)
        overrides.set(path, type);
    }
    if (getLocalName(element.name) === "Default") {
      const extension = getAttribute(element, null, "Extension");
      if (extension !== null)
        defaults.set(extension.toLowerCase(), type);
    }
  }
  return {
    rootName: root.name,
    overrides,
    defaults,
    contentTypeOf: (name) => {
      const path = resolvePackageRelationshipTarget(name, "_rels/.rels");
      if (path === undefined)
        return;
      return overrides.get(path) ?? defaults.get(path.slice(path.lastIndexOf(".") + 1));
    }
  };
};
var registerContentTypeParts = (xml, parts) => {
  const { rootName, overrides, defaults } = readContentTypes(xml);
  const prefix = getNamespacePrefix(rootName);
  const name = prefix ? `${prefix}:Override` : "Override";
  const additions = [];
  for (const part of parts) {
    const path = resolvePackageRelationshipTarget(part.partName, "_rels/.rels");
    if (path === undefined)
      return panic("A registered part must have a safe package URI.");
    const type = overrides.get(path);
    if (type !== undefined) {
      if (type !== part.contentType)
        return panic("A part's registered content type cannot change.");
      continue;
    }
    const extension = path.slice(path.lastIndexOf(".") + 1);
    if (defaults.get(extension) === part.contentType)
      continue;
    additions.push(`<${name} PartName="${escapeXmlAttribute(part.partName)}" ContentType="${escapeXmlAttribute(part.contentType)}"/>`);
    overrides.set(path, part.contentType);
  }
  return additions.length === 0 ? xml : appendToXmlRoot(xml, {
    rootName,
    markup: additions.join("")
  });
};
var ensureContentTypePart = (xml, part) => {
  const path = resolvePackageRelationshipTarget(part.partName, "_rels/.rels");
  const overrides = getChildElements(parseXmlDocument(xml)).flatMap((element) => {
    const name = getAttribute(element, null, "PartName");
    return getNamespaceUri(element) === OOXML_NS.ct && getLocalName(element.name) === "Override" && name !== null && resolvePackageRelationshipTarget(name, "_rels/.rels") === path ? [getAttribute(element, null, "ContentType")] : [];
  });
  return overrides.every((type) => type === part.contentType) ? registerContentTypeParts(xml, [part]) : replaceContentTypePart(xml, part);
};
var replaceContentTypePart = (xml, part) => {
  const path = resolvePackageRelationshipTarget(part.partName, "_rels/.rels");
  if (path === undefined)
    return panic("A replaced part must have a safe package URI.");
  const parsed = parseStreamingXmlWithSourceRanges(xml);
  if (parsed.status !== "parsed")
    return panic("The package content-type registry must be well formed.");
  const root = getChildElements(parsed.value).find((element) => getLocalName(element.name) === "Types" && getNamespaceUri(element) === OOXML_NS.ct);
  if (!root)
    return panic("The package content-type registry must have a valid Types root.");
  const splices = getChildElements(root).flatMap((element) => {
    if (getNamespaceUri(element) !== OOXML_NS.ct || getLocalName(element.name) !== "Override")
      return [];
    const name = getAttribute(element, null, "PartName");
    const target = name === null ? undefined : resolvePackageRelationshipTarget(name, "_rels/.rels");
    if (target?.toLowerCase() !== path.toLowerCase())
      return [];
    const range = getXmlSourceRange(element);
    return range ? [{ ...range, newXml: "" }] : panic("A content-type override must have a source range.");
  });
  const without = spliceXml(xml, splices) ?? panic("A registry removal must preserve XML ranges.");
  return part.contentType === undefined ? without : registerContentTypeParts(without, [
    { partName: part.partName, contentType: part.contentType }
  ]);
};
export {
  ensureContentTypePart,
  readContentTypes,
  registerContentTypeParts,
  replaceContentTypePart
};
