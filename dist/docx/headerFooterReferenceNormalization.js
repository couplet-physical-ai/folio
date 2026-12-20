// src/docx/headerFooterReferenceNormalization.ts
import { PARSE_WARNING_CODES } from "@stll/docx-core/model";
var DANGLING_HEADER_REFERENCE_WARNING = PARSE_WARNING_CODES.danglingHeaderReference;
var DANGLING_FOOTER_REFERENCE_WARNING = PARSE_WARNING_CODES.danglingFooterReference;
var normalizeHeaderFooterReferences = ({
  documentBody,
  headers,
  footers
}) => {
  let removedDanglingHeaderReferences = 0;
  let removedDanglingFooterReferences = 0;
  const normalizeSectionProperties = (sectionProperties) => {
    const headerResult = removeDanglingReferences(sectionProperties.headerReferences, headers);
    if (headerResult.changed) {
      removedDanglingHeaderReferences += headerResult.removed;
      if (headerResult.references.length > 0) {
        sectionProperties.headerReferences = headerResult.references;
      } else {
        delete sectionProperties.headerReferences;
      }
    }
    const footerResult = removeDanglingReferences(sectionProperties.footerReferences, footers);
    if (footerResult.changed) {
      removedDanglingFooterReferences += footerResult.removed;
      if (footerResult.references.length > 0) {
        sectionProperties.footerReferences = footerResult.references;
      } else {
        delete sectionProperties.footerReferences;
      }
    }
  };
  forEachSectionProperties(documentBody, normalizeSectionProperties);
  return {
    removedDanglingHeaderReferences,
    removedDanglingFooterReferences
  };
};
var forEachSectionProperties = (documentBody, visit) => {
  const seen = new Set;
  const visitOnce = (sectionProperties) => {
    if (!sectionProperties || seen.has(sectionProperties)) {
      return;
    }
    seen.add(sectionProperties);
    visit(sectionProperties);
  };
  const visitBlocks = (blocks) => {
    for (const block of blocks) {
      if (block.type === "paragraph") {
        visitOnce(block.sectionProperties);
      } else if (block.type === "table") {
        visitTable(block);
      } else if (block.type === "blockSdt" || block.type === "blockCustomXml") {
        visitBlocks(block.content);
      }
    }
  };
  const visitTable = (table) => {
    for (const row of table.rows) {
      for (const cell of row.cells) {
        visitBlocks(cell.content);
      }
    }
  };
  visitBlocks(documentBody.content);
  visitOnce(documentBody.finalSectionProperties);
  for (const section of documentBody.sections ?? []) {
    visitOnce(section.properties);
  }
};
var assignHeaderFooterRoles = ({
  documentBody,
  headers,
  footers
}) => {
  const assigned = new Set;
  const assign = (references, parts) => {
    for (const { type, rId } of references ?? []) {
      const part = parts?.get(rId);
      if (!part || assigned.has(part)) {
        continue;
      }
      assigned.add(part);
      part.hdrFtrType = type;
    }
  };
  forEachSectionProperties(documentBody, (sectionProperties) => {
    assign(sectionProperties.headerReferences, headers);
    assign(sectionProperties.footerReferences, footers);
  });
};
var removeDanglingReferences = (references, validParts) => {
  if (!references || !validParts) {
    return { changed: false, references: references ?? [], removed: 0 };
  }
  const kept = references.filter((reference) => validParts.has(reference.rId));
  return {
    changed: kept.length !== references.length,
    references: kept,
    removed: references.length - kept.length
  };
};
export {
  DANGLING_FOOTER_REFERENCE_WARNING,
  DANGLING_HEADER_REFERENCE_WARNING,
  assignHeaderFooterRoles,
  normalizeHeaderFooterReferences
};
