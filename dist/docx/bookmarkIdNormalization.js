// src/docx/bookmarkIdNormalization.ts
import { panic } from "better-result";
import { scanSelectedStreamingXmlElements } from "./selectedXmlIdentityScan.js";
import {
  findAttributeByNamespaceUri,
  getLocalName,
  getNamespaceUri,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
var bookmarkIdentity = (element) => {
  if (!WORDPROCESSINGML_NAMESPACE_URIS.has(getNamespaceUri(element) ?? ""))
    return null;
  const name = getLocalName(element.name);
  if (name !== "bookmarkStart" && name !== "bookmarkEnd")
    return null;
  const attribute = findAttributeByNamespaceUri(element, WORDPROCESSINGML_NAMESPACE_URIS, "id");
  if (!attribute)
    return null;
  const id = Number(attribute.value);
  if (!Number.isSafeInteger(id) || id < 0)
    return null;
  return { name, attribute: attribute.name, id };
};
var normalizeBookmarkIdsInXmlParts = (parts) => {
  const candidates = [...parts].filter(([, xml]) => /bookmark(?:Start|End)/u.test(xml));
  const reserved = new Set;
  const repeated = new Set;
  const markersByPart = new Map;
  for (const [path, xml] of candidates) {
    const starts = new Set;
    const markers = [];
    const scanned = scanSelectedStreamingXmlElements(xml, ({ element, attributeValueSpans }) => {
      const marker = bookmarkIdentity(element);
      if (!marker)
        return;
      const span = attributeValueSpans.get(marker.attribute);
      if (!span)
        panic("Missing bookmark identity source span");
      markers.push({ marker, ...span });
      reserved.add(marker.id);
      if (marker.name === "bookmarkStart") {
        if (starts.has(marker.id))
          repeated.add(path);
        starts.add(marker.id);
      }
    });
    if (scanned.status === "unsupported") {
      repeated.delete(path);
      continue;
    }
    markersByPart.set(path, markers);
  }
  if (repeated.size === 0)
    return parts;
  let next = 0;
  const allocate = () => {
    while (reserved.has(next))
      next += 1;
    const id = next++;
    reserved.add(id);
    return id;
  };
  const normalized = new Map(parts);
  for (const [path, xml] of candidates) {
    if (!repeated.has(path))
      continue;
    const seen = new Set;
    const open = new Map;
    const chunks = [];
    let cursor = 0;
    for (const { marker, start, end } of markersByPart.get(path) ?? []) {
      let id = marker.id;
      if (marker.name === "bookmarkStart") {
        if (seen.has(id))
          id = allocate();
        seen.add(marker.id);
        let queue = open.get(marker.id);
        if (!queue) {
          queue = { ids: [], cursor: 0 };
          open.set(marker.id, queue);
        }
        queue.ids.push(id);
      } else {
        const queue = open.get(marker.id);
        const paired = queue?.ids.at(queue.cursor);
        if (paired !== undefined && queue) {
          id = paired;
          queue.cursor += 1;
        }
      }
      if (id === marker.id)
        continue;
      chunks.push(xml.slice(cursor, start), String(id));
      cursor = end;
    }
    chunks.push(xml.slice(cursor));
    normalized.set(path, chunks.join(""));
  }
  return normalized;
};
export {
  normalizeBookmarkIdsInXmlParts
};
