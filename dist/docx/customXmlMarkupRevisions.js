// src/docx/customXmlMarkupRevisions.ts
import {
  getAttributeByNamespaceUri,
  getLocalName,
  getNamespaceUri,
  OOXML_NAMESPACE_SCOPE,
  parseXml,
  resolveAttributeNamespaceUri,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
var MARKERS = new Map([
  ["customXmlInsRangeStart", { kind: "insertion", edge: "start" }],
  ["customXmlInsRangeEnd", { kind: "insertion", edge: "end" }],
  ["customXmlDelRangeStart", { kind: "deletion", edge: "start" }],
  ["customXmlDelRangeEnd", { kind: "deletion", edge: "end" }]
]);
var START_ATTRIBUTES = new Set(["id", "author", "date"]);
var END_ATTRIBUTES = new Set(["id"]);
var readElement = (xml) => {
  try {
    return parseXml(xml, OOXML_NAMESPACE_SCOPE);
  } catch {
    return;
  }
};
var markerOf = (block) => {
  if (block?.type !== "preservedBlock" || !block.xml.includes("customXml"))
    return;
  const element = readElement(block.xml)?.elements?.find(({ type }) => type === "element");
  if (element === undefined)
    return;
  if (!WORDPROCESSINGML_NAMESPACE_URIS.has(getNamespaceUri(element) ?? ""))
    return;
  const marker = MARKERS.get(getLocalName(element.name));
  if (marker === undefined)
    return;
  if ((element.elements ?? []).length > 0)
    return;
  const allowed = marker.edge === "start" ? START_ATTRIBUTES : END_ATTRIBUTES;
  for (const name of Object.keys(element.attributes ?? {})) {
    if (name === "xmlns" || name.startsWith("xmlns:"))
      continue;
    if (!allowed.has(getLocalName(name)) || !WORDPROCESSINGML_NAMESPACE_URIS.has(resolveAttributeNamespaceUri(element, name) ?? ""))
      return;
  }
  const read = (name) => getAttributeByNamespaceUri(element, WORDPROCESSINGML_NAMESPACE_URIS, name);
  const rawId = read("id");
  if (rawId === null || !/^\d+$/u.test(rawId))
    return;
  const id = Number.parseInt(rawId, 10);
  if (!Number.isSafeInteger(id))
    return;
  const info = { id, author: "" };
  if (marker.edge === "start") {
    const author = read("author");
    if (author === null || author.trim() !== author || author.length === 0)
      return;
    info.author = author;
    const date = read("date");
    if (date !== null) {
      if (date.trim() !== date || date.length === 0)
        return;
      info.date = date;
    }
  }
  return { ...marker, id, info };
};
var withCustomXmlMarkupRevisions = (blocks) => {
  const out = [];
  let index = 0;
  while (index < blocks.length) {
    const block = blocks[index];
    index += 1;
    if (block === undefined)
      continue;
    if (block.type !== "blockCustomXml") {
      out.push(block);
      continue;
    }
    let element = block;
    for (;; ) {
      const start = markerOf(out.at(-1));
      const end = markerOf(blocks[index]);
      if (start?.edge !== "start" || end?.edge !== "end" || start.kind !== end.kind || start.id !== end.id || element[start.kind] !== undefined)
        break;
      out.pop();
      index += 1;
      const record = { info: start.info };
      element = start.kind === "insertion" ? Object.assign({}, element, { insertion: record }) : Object.assign({}, element, { deletion: record });
    }
    out.push(element);
  }
  return out;
};
export {
  withCustomXmlMarkupRevisions
};
