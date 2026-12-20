// src/watermark/index.ts
import { isEmptyParagraph } from "../docx/paragraphParser.js";
import { cloneParagraphWithPropertySource } from "../docx/paragraphPropertySource.js";
var ALLOWED_EXTERNAL_IMAGE_SCHEMES = new Set(["http:", "https:"]);
function isAllowedExternalWatermarkImageUrl(target) {
  try {
    return ALLOWED_EXTERNAL_IMAGE_SCHEMES.has(new URL(target).protocol);
  } catch {
    return false;
  }
}
function getDocumentWatermark(doc) {
  const headers = doc.package.headers;
  if (!headers) {
    return;
  }
  for (const header of headers.values()) {
    if (header.watermark) {
      return header.watermark;
    }
  }
  return;
}
function setDocumentWatermark(doc, watermark) {
  const headers = doc.package.headers;
  const nextHeaders = new Map;
  if (headers) {
    for (const [rId, header] of headers) {
      const next = { ...header };
      const retainedHostIndex = next.watermarkBlockIndex;
      const retainedHost = next.rawWatermarkXml !== undefined && retainedHostIndex !== undefined ? next.content.at(retainedHostIndex) : undefined;
      if (retainedHostIndex !== undefined && retainedHost?.type === "paragraph" && isEmptyParagraph(retainedHost)) {
        next.content = [...next.content];
        next.content.splice(retainedHostIndex, 1);
      }
      if (watermark === undefined) {
        delete next.watermark;
        delete next.watermarkBlockIndex;
      } else {
        next.watermark = { ...watermark };
      }
      delete next.rawWatermarkXml;
      nextHeaders.set(rId, next);
    }
  }
  const withExisting = {
    ...doc,
    package: { ...doc.package, headers: nextHeaders }
  };
  if (watermark === undefined) {
    return withExisting;
  }
  return ensureWatermarkHeaderCoverage(withExisting, watermark);
}
function ensureWatermarkHeaderCoverage(doc, watermark) {
  const body = doc.package.document;
  const headers = new Map(doc.package.headers);
  const evenOddMode = doc.package.settings?.evenAndOddHeaders === true;
  const resolvesType = (props, type) => props.headerReferences?.some((ref) => ref.type === type && headers.has(ref.rId)) ?? false;
  const usedRIds = new Set([
    ...doc.package.relationships?.keys() ?? [],
    ...headers.keys(),
    ...doc.package.footers?.keys() ?? []
  ]);
  const coverageRIdByType = new Map;
  const coverageRId = (type) => {
    const existing = coverageRIdByType.get(type);
    if (existing !== undefined) {
      return existing;
    }
    let candidate = `rId_wm_${type}`;
    let suffix = 1;
    while (usedRIds.has(candidate)) {
      suffix += 1;
      candidate = `rId_wm_${type}_${suffix}`;
    }
    usedRIds.add(candidate);
    coverageRIdByType.set(type, candidate);
    return candidate;
  };
  const slots = [];
  for (const [index, block] of body.content.entries()) {
    if (block.type === "paragraph" && block.sectionProperties) {
      slots.push({ props: block.sectionProperties, blockIndex: index });
    }
  }
  slots.push({ props: body.finalSectionProperties ?? {}, blockIndex: null });
  const additions = slots.map(() => []);
  const planType = (type, sectionNeedsType) => {
    let inherited = false;
    for (const [index, slot] of slots.entries()) {
      if (resolvesType(slot.props, type)) {
        inherited = true;
        continue;
      }
      if (sectionNeedsType(slot.props) && !inherited) {
        additions[index]?.push({ type, rId: coverageRId(type) });
        inherited = true;
      }
    }
  };
  planType("default", () => true);
  planType("first", (props) => props.titlePg === true);
  if (evenOddMode) {
    planType("even", () => true);
  }
  if (additions.every((refs) => refs.length === 0)) {
    return doc;
  }
  const coverageTypeByRId = new Map;
  for (const ref of additions.flat()) {
    coverageTypeByRId.set(ref.rId, ref.type);
  }
  for (const [rId, type] of coverageTypeByRId) {
    if (!headers.has(rId)) {
      headers.set(rId, {
        type: "header",
        hdrFtrType: type,
        content: [],
        watermark: { ...watermark }
      });
    }
  }
  const withRefs = (props, refs) => refs.length === 0 ? props : {
    ...props,
    headerReferences: [...props.headerReferences ?? [], ...refs]
  };
  const additionsByBlock = new Map;
  for (const [index, slot] of slots.entries()) {
    if (slot.blockIndex !== null) {
      additionsByBlock.set(slot.blockIndex, additions[index] ?? []);
    }
  }
  const newContent = body.content.map((block, index) => {
    const refs = additionsByBlock.get(index);
    if (block.type === "paragraph" && block.sectionProperties && refs !== undefined && refs.length > 0) {
      return cloneParagraphWithPropertySource(block, {
        sectionProperties: withRefs(block.sectionProperties, refs)
      });
    }
    return block;
  });
  const newFinal = withRefs(body.finalSectionProperties ?? {}, additions.at(-1) ?? []);
  return {
    ...doc,
    package: {
      ...doc.package,
      headers,
      document: {
        ...body,
        content: newContent,
        finalSectionProperties: newFinal
      }
    }
  };
}
export {
  ensureWatermarkHeaderCoverage,
  getDocumentWatermark,
  isAllowedExternalWatermarkImageUrl,
  setDocumentWatermark
};
