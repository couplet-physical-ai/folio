// src/canonical/canonicalOperations.ts
import { DOCUMENT_OP_TYPES } from "@stll/docx-core/ops";
import { visitDocxParagraphs } from "../docx/paragraphTraversal.js";
import {
  generateHexId,
  isValidHexId,
  MAX_HEX_ID_EXCLUSIVE
} from "../utils/hexId.js";
import { DOCUMENT_OP_TYPES as DOCUMENT_OP_TYPES2 } from "@stll/docx-core/ops";
var canonicalFinalSectionIndex = (document) => document.package.document.content.filter((block) => block.type === "paragraph" && block.sectionProperties !== undefined).length;
var withCanonicalParagraphIds = (content, document) => {
  const taken = new Set;
  const {
    document: documentBody,
    headers,
    footers,
    footnotes,
    endnotes
  } = document.package;
  visitDocxParagraphs({ documentBody, headers, footers, footnotes, endnotes }, (paragraph) => {
    if (paragraph.paraId)
      taken.add(paragraph.paraId.toUpperCase());
  });
  const owned = structuredClone(content);
  visitDocxParagraphs({ documentBody: { content: owned } }, (paragraph) => {
    if (paragraph.paraId && isValidHexId(paragraph.paraId) && Number.parseInt(paragraph.paraId, 16) > 0 && Number.parseInt(paragraph.paraId, 16) < MAX_HEX_ID_EXCLUSIVE && !taken.has(paragraph.paraId.toUpperCase())) {
      taken.add(paragraph.paraId.toUpperCase());
      return;
    }
    let paraId = generateHexId();
    while (taken.has(paraId))
      paraId = generateHexId();
    taken.add(paraId);
    paragraph.paraId = paraId;
  });
  return owned;
};
var createCanonicalHeaderFooterOperation = ({
  document,
  position,
  referenceType,
  sectionIndex = canonicalFinalSectionIndex(document)
}) => {
  const occupied = new Set([
    ...document.package.headers?.keys() ?? [],
    ...document.package.footers?.keys() ?? [],
    ...document.package.relationships?.keys() ?? []
  ]);
  const base = `rId_new_${position}_${referenceType}`;
  let rId = base;
  let suffix = 2;
  while (occupied.has(rId))
    rId = `${base}_${suffix++}`;
  return {
    type: DOCUMENT_OP_TYPES.CREATE_HEADER_FOOTER,
    sectionIndex,
    story: { kind: position, rId },
    referenceType,
    content: withCanonicalParagraphIds([{ type: "paragraph", content: [] }], document)
  };
};
var removeCanonicalHeaderFooterOperations = ({
  document,
  position,
  rId
}) => {
  const properties = [];
  for (const block of document.package.document.content) {
    if (block.type === "paragraph" && block.sectionProperties)
      properties.push(block.sectionProperties);
  }
  properties.push(document.package.document.finalSectionProperties ?? {});
  const operations = [];
  for (const [sectionIndex, section] of properties.entries()) {
    const references = position === "header" ? section.headerReferences : section.footerReferences;
    for (const reference of references ?? []) {
      if (reference.rId !== rId)
        continue;
      operations.push({
        type: DOCUMENT_OP_TYPES.REMOVE_HEADER_FOOTER,
        sectionIndex,
        story: { kind: position, rId },
        referenceType: reference.type
      });
    }
  }
  return operations;
};
var createCanonicalSectionPropertiesOperation = (document, patch) => ({
  type: DOCUMENT_OP_TYPES.SET_SECTION_PROPS,
  sectionIndex: canonicalFinalSectionIndex(document),
  patch
});
export {
  DOCUMENT_OP_TYPES2 as DOCUMENT_OP_TYPES,
  canonicalFinalSectionIndex,
  createCanonicalHeaderFooterOperation,
  createCanonicalSectionPropertiesOperation,
  removeCanonicalHeaderFooterOperations,
  withCanonicalParagraphIds
};
