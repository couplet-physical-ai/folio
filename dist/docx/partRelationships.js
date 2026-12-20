// src/docx/partRelationships.ts
import { panic } from "better-result";
import { escapeXmlAttribute } from "@stll/docx-core";
import { mintRelationshipId } from "@stll/docx-core/model";
import {
  getXmlSourceRange,
  parseStreamingXml,
  parseStreamingXmlWithSourceRanges
} from "@stll/docx-core/xml";
import { resolvePackageRelationshipTarget } from "./packageParts.js";
import { PACKAGE_RELATIONSHIPS_NAMESPACE_URI } from "./packageRelationshipsRoot.js";
import { parseRelationships, relationshipsFromRoot } from "./relsParser.js";
import { spliceXml } from "./selectiveXmlPatch.js";
import {
  getAttribute,
  getChildElements,
  getLocalName,
  getNamespacePrefix,
  getNamespaceUri
} from "./xmlParser.js";
import { appendToXmlRoot } from "./xmlRootInsertion.js";
var EMPTY_RELS_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
` + `<Relationships xmlns="${PACKAGE_RELATIONSHIPS_NAMESPACE_URI}"></Relationships>`;
var reaches = ({ relsPath, partPath }, target) => resolvePackageRelationshipTarget(target, relsPath) === partPath.toLowerCase();
var isRelationshipsRoot = (element) => getLocalName(element.name) === "Relationships" && getNamespaceUri(element) === PACKAGE_RELATIONSHIPS_NAMESPACE_URI;
var relationshipAppender = (xml, reservedIds = []) => {
  const parsed = parseStreamingXml(xml);
  if (parsed.status !== "parsed")
    return null;
  const [root, extra] = getChildElements(parsed.value);
  if (!root?.name || extra || !isRelationshipsRoot(root))
    return null;
  const rootName = root.name;
  const prefix = getNamespacePrefix(rootName);
  const name = prefix ? `${prefix}:Relationship` : "Relationship";
  const held = new Set(reservedIds);
  for (const child of getChildElements(root)) {
    const id = getAttribute(child, null, "Id");
    if (id !== null)
      held.add(id);
  }
  let next = 1;
  for (const id of held) {
    const number = /^rId(?<number>\d{1,15})$/u.exec(id)?.groups?.["number"];
    if (number !== undefined)
      next = Math.max(next, Number(number) + 1);
  }
  return {
    root,
    nextId: () => {
      let id = mintRelationshipId(next);
      while (held.has(id)) {
        next += 1;
        id = mintRelationshipId(next);
      }
      next += 1;
      return id;
    },
    withEntries: (entries) => entries.length === 0 ? xml : appendToXmlRoot(xml, {
      rootName,
      markup: entries.map(({ id, type, target, targetMode }) => `<${name} Id="${escapeXmlAttribute(id)}" Type="${escapeXmlAttribute(type)}" Target="${escapeXmlAttribute(target)}"${targetMode === "External" ? ' TargetMode="External"' : ""}/>`).join("")
    })
  };
};
var withPartRelationship = (xml, relationship) => {
  const writer = relationshipAppender(xml);
  if (!writer)
    return null;
  const relationships = relationshipsFromRoot(writer.root);
  for (const { type, target, targetMode } of relationships.values()) {
    if (type === relationship.type && targetMode !== "External" && reaches(relationship, target))
      return xml;
  }
  const owner = relationship.relsPath.replace(/_rels\/[^/]*$/u, "");
  const target = relationship.partPath.startsWith(owner) ? relationship.partPath.slice(owner.length) : `/${relationship.partPath}`;
  return writer.withEntries([
    { id: writer.nextId(), type: relationship.type, target }
  ]);
};
var withoutPartRelationship = (xml, relationship) => {
  const parsed = parseStreamingXmlWithSourceRanges(xml);
  const root = parsed.status === "parsed" ? getChildElements(parsed.value).find(isRelationshipsRoot) : undefined;
  if (root === undefined)
    return xml;
  const relationships = parseRelationships(xml);
  const splices = getChildElements(root).flatMap((element) => {
    const id = getAttribute(element, null, "Id");
    const target = getAttribute(element, null, "Target");
    if (id === null || target === null || relationships.get(id)?.type !== relationship.type || !reaches(relationship, target))
      return [];
    const range = getXmlSourceRange(element) ?? panic("A parsed relationship must have a source range.");
    return [{ ...range, newXml: "" }];
  });
  return spliceXml(xml, splices) ?? panic("A relationship removal must preserve XML ranges.");
};
export {
  EMPTY_RELS_XML,
  relationshipAppender,
  withPartRelationship,
  withoutPartRelationship
};
