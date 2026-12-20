// src/docx/boundControlValues.ts
import { itemBefore } from "../utils/listItems.js";
import { relationshipsPartOf } from "./copiedPackageParts.js";
import { resolvePackageRelationshipTarget } from "./packageParts.js";
import { parseRelationships, RELATIONSHIP_TYPES } from "./relsParser.js";
import {
  findWordprocessingChild,
  getAttributeByNamespaceUri,
  getChildElements,
  getLocalName,
  getTextContent,
  parseXmlDocument,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
var STORE_NAMESPACES = new Set([
  "http://schemas.openxmlformats.org/officeDocument/2006/customXml",
  "http://purl.oclc.org/ooxml/officeDocument/customXml"
]);
var PROPERTIES_TYPES = new Set([
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships/customXmlProps",
  "http://purl.oclc.org/ooxml/officeDocument/relationships/customXmlProps"
]);
var MAX_BINDING_WORK = 32 * 1024 * 1024;
function storesById(parts, rels) {
  const stores = new Map;
  let remaining = MAX_BINDING_WORK;
  const visited = new Set;
  for (const rel of rels.values()) {
    if (rel.type !== RELATIONSHIP_TYPES.customXml || rel.targetMode === "External")
      continue;
    const path = resolvePackageRelationshipTarget(rel.target, "word/_rels/document.xml.rels");
    if (!path || visited.has(path) || !path.startsWith("customxml/"))
      continue;
    visited.add(path);
    const xml = parts.get(path);
    const relPath = relationshipsPartOf(path);
    const links = parts.get(relPath);
    if (!xml || !links)
      continue;
    for (const link of parseRelationships(links).values()) {
      if (!PROPERTIES_TYPES.has(link.type) || link.targetMode === "External")
        continue;
      const target = resolvePackageRelationshipTarget(link.target, relPath);
      const props = target && parts.get(target);
      if (!props)
        continue;
      remaining -= props.length;
      if (remaining < 0) {
        stores.clear();
        return stores;
      }
      const root = parseXmlDocument(props);
      if (!root?.name || !STORE_NAMESPACES.has(root.namespaceUri ?? "") || getLocalName(root.name) !== "datastoreItem")
        continue;
      const id = getAttributeByNamespaceUri(root, STORE_NAMESPACES, "itemID")?.toLowerCase();
      if (id) {
        const data = stores.has(id) ? null : parseXmlDocument(xml);
        stores.set(id, data ? { root: data, size: xml.length } : null);
      }
      break;
    }
  }
  return stores;
}
var wordAttribute = (element, name) => getAttributeByNamespaceUri(element, WORDPROCESSINGML_NAMESPACE_URIS, name);
function scalar(root, binding) {
  const path = wordAttribute(binding, "xpath");
  if (!path?.startsWith("/") || path.length > 4096)
    return;
  const mappings = wordAttribute(binding, "prefixMappings") ?? "";
  const prefixes = new Map;
  for (const match of mappings.matchAll(/xmlns:([\w.-]+)\s*=\s*(?:"([^"]+)"|'([^']+)')/gu)) {
    const [, prefix, double, single] = match;
    if (prefix && (double || single))
      prefixes.set(prefix, double ?? single ?? "");
  }
  let node = { elements: [root] };
  const steps = path.slice(1).split("/");
  for (const [i, step] of steps.entries()) {
    if (step === "text()" && i === steps.length - 1)
      break;
    const parts = /^(@)?(?:([\w.-]+):)?([\w.-]+)(?:\[([1-9]\d*)\])?$/u.exec(step);
    if (!parts)
      return;
    const [, attribute, prefix, name, position] = parts;
    if (!name)
      return;
    const uri = prefix ? prefixes.get(prefix) : "";
    if (uri === undefined)
      return;
    if (attribute) {
      if (i !== steps.length - 1 || position)
        return;
      if (uri)
        return getAttributeByNamespaceUri(node, new Set([uri]), name) ?? undefined;
      const value = node.attributes?.[name];
      return typeof value === "string" || typeof value === "number" ? String(value) : undefined;
    }
    const matches = getChildElements(node).filter((child) => child.name && getLocalName(child.name) === name && (child.namespaceUri ?? "") === uri);
    const next = itemBefore(matches, Number(position ?? 1));
    if (!next)
      return;
    node = next;
  }
  if (getChildElements(node).length > 0)
    return;
  return getTextContent(node);
}
var isWord = (node, name) => node.name !== undefined && getLocalName(node.name) === name && WORDPROCESSINGML_NAMESPACE_URIS.has(node.namespaceUri ?? "");
function refreshBoundControls(document, parts, rels) {
  const stores = storesById(parts, rels);
  if (!stores.size)
    return;
  let remaining = MAX_BINDING_WORK;
  const pending = [document];
  while (pending.length) {
    const node = pending.pop();
    if (!node)
      break;
    for (const child of getChildElements(node))
      pending.push(child);
    if (!isWord(node, "sdt"))
      continue;
    const properties = findWordprocessingChild(node, "sdtPr");
    const binding = findWordprocessingChild(properties, "dataBinding");
    if (!binding || !findWordprocessingChild(properties, "text"))
      continue;
    const id = wordAttribute(binding, "storeItemID")?.toLowerCase();
    const store = id && stores.get(id);
    if (!store)
      continue;
    const content = findWordprocessingChild(node, "sdtContent");
    const children = getChildElements(content);
    const paragraph = findWordprocessingChild(content, "p");
    if (paragraph && children.length !== 1)
      continue;
    const runs = paragraph ? getChildElements(paragraph).filter((el) => !isWord(el, "pPr")) : children;
    if (!runs.every((el) => isWord(el, "r")))
      continue;
    const texts = runs.flatMap(getChildElements).filter((el) => !isWord(el, "rPr"));
    if (!texts.length || !texts.every((el) => isWord(el, "t")))
      continue;
    remaining -= store.size;
    if (remaining < 0)
      return;
    const value = scalar(store.root, binding);
    if (value === undefined)
      continue;
    for (const [i, text] of texts.entries()) {
      text.elements = [{ type: "text", text: i === 0 ? value : "" }];
    }
  }
}
export {
  refreshBoundControls
};
