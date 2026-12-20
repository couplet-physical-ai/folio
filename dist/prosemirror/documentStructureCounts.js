// src/prosemirror/documentStructureCounts.ts
import { canonicalJson } from "../utils/canonicalJson.js";
import { sectionPropertiesOf } from "./sectionCarrier.js";
var blockStructures = new WeakMap;
var relativePath = (parentPath, index) => parentPath.length === 0 ? `${index}` : `${parentPath}.${index}`;
var blockStructureOf = (block) => {
  const cached = blockStructures.get(block);
  if (cached)
    return cached;
  const records = [];
  const endpoints = [];
  let paragraphs = 0;
  const visit = (node, path) => {
    records.push(node.type.name === "paragraph" ? [path, node.type.name, node.attrs["paraId"] ?? null] : [path, node.type.name, canonicalJson(node.attrs)]);
    if (node.type.name === "paragraph") {
      paragraphs++;
      const sectionProperties = sectionPropertiesOf(node);
      if (sectionProperties !== null)
        endpoints.push({
          path,
          paraId: node.attrs["paraId"] ?? null,
          sectionProperties
        });
      return;
    }
    node.forEach((child, _offset, index) => visit(child, relativePath(path, index)));
  };
  visit(block, "");
  const structure = {
    records: JSON.stringify(records),
    paragraphs,
    endpoints
  };
  blockStructures.set(block, structure);
  return structure;
};
function countDocumentStructure(doc) {
  let paragraphs = 0;
  const sectionRecords = new Set;
  const blockRecords = [];
  const endpointRecords = [];
  doc.forEach((block, _offset, index) => {
    const structure = blockStructureOf(block);
    blockRecords.push(structure.records);
    paragraphs += structure.paragraphs;
    for (const endpoint of structure.endpoints) {
      sectionRecords.add(endpoint.sectionProperties);
      endpointRecords.push({
        ...endpoint,
        path: endpoint.path.length === 0 ? `${index}` : `${index}.${endpoint.path}`
      });
    }
  });
  return {
    blockStructureFingerprint: blockRecords.join("\x01"),
    sectionRecords,
    paragraphs,
    sectionEndpoints: sectionRecords.size,
    sectionEndpointFingerprint: canonicalJson(endpointRecords)
  };
}
export {
  countDocumentStructure
};
