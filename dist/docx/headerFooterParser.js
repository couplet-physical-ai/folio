// src/docx/headerFooterParser.ts
import { markMisplacedAutomaticNoteMarks } from "./automaticNoteMarkImport.js";
import { parseBlockContent } from "./blockContentParser.js";
import {
  parseHeaderReference,
  parseFooterReference,
  parseHeaderReferences,
  parseFooterReferences
} from "./headerFooterRefParser.js";
import { assignHeaderFooterVerbatimXml } from "./headerFooterVerbatim.js";
import { markUnnamedParagraphIds } from "./packageUnnamedParagraphIds.js";
import { cloneParagraphWithPropertySource } from "./paragraphPropertySource.js";
import { standalonePreviewLedger } from "./previewBudget.js";
import { parseWatermark } from "./watermarkParser.js";
import { collectXmlnsDeclarations, getLocalName, parseXml } from "./xmlParser.js";
function parseHeader(headerXml, hdrFtrType = "default", styles = null, theme = null, numbering = null, rels = null, media = null, previews = standalonePreviewLedger(), unnamedIds, context) {
  const result = {
    type: "header",
    hdrFtrType,
    content: []
  };
  if (!headerXml) {
    return result;
  }
  const doc = parseXml(headerXml);
  markUnnamedParagraphIds(doc, unnamedIds);
  const rootElement = doc.elements?.find((el) => el.type === "element" && getLocalName(el.name ?? "") === "hdr");
  if (!rootElement) {
    return result;
  }
  markMisplacedAutomaticNoteMarks({ root: rootElement, context });
  const watermarkResult = parseWatermark(rootElement);
  if (watermarkResult) {
    result.watermark = watermarkResult.watermark;
    result.rawWatermarkXml = watermarkResult.rawParagraphXml;
    result.watermarkBlockIndex = watermarkResult.blockIndex;
  }
  result.content = parseBlockContent(rootElement, styles, theme, numbering, rels, media, {
    inHeaderFooter: true,
    rootXmlns: collectXmlnsDeclarations(rootElement),
    previews
  });
  if (watermarkResult) {
    const host = result.content.at(watermarkResult.blockIndex);
    if (host?.type === "paragraph") {
      previews.release(host.content);
      result.content[watermarkResult.blockIndex] = cloneParagraphWithPropertySource(host, {
        content: []
      });
    }
  }
  assignHeaderFooterVerbatimXml(result, headerXml);
  return result;
}
function parseFooter(footerXml, hdrFtrType = "default", styles = null, theme = null, numbering = null, rels = null, media = null, previews = standalonePreviewLedger(), unnamedIds, context) {
  const result = {
    type: "footer",
    hdrFtrType,
    content: []
  };
  if (!footerXml) {
    return result;
  }
  const doc = parseXml(footerXml);
  markUnnamedParagraphIds(doc, unnamedIds);
  const rootElement = doc.elements?.find((el) => el.type === "element" && getLocalName(el.name ?? "") === "ftr");
  if (!rootElement) {
    return result;
  }
  markMisplacedAutomaticNoteMarks({ root: rootElement, context });
  result.content = parseBlockContent(rootElement, styles, theme, numbering, rels, media, {
    inHeaderFooter: true,
    rootXmlns: collectXmlnsDeclarations(rootElement),
    previews
  });
  assignHeaderFooterVerbatimXml(result, footerXml);
  return result;
}
function parseHeaderFooter(xml, isHeader, hdrFtrType = "default", styles = null, theme = null, numbering = null, rels = null, media = null) {
  if (isHeader) {
    return parseHeader(xml, hdrFtrType, styles, theme, numbering, rels, media);
  }
  return parseFooter(xml, hdrFtrType, styles, theme, numbering, rels, media);
}
function createHeaderFooterMap(byId) {
  return {
    byId,
    get(rId) {
      return byId.get(rId);
    },
    has(rId) {
      return byId.has(rId);
    },
    getAll() {
      return Array.from(byId.values());
    },
    getByType(type) {
      for (const hf of byId.values()) {
        if (hf.hdrFtrType === type) {
          return hf;
        }
      }
      return;
    }
  };
}
function createEmptyHeaderFooterMap() {
  return createHeaderFooterMap(new Map);
}
function buildHeaderFooterMap(references, xmlContents, isHeader, styles = null, theme = null, numbering = null, rels = null, media = null) {
  const byId = new Map;
  for (const ref of references) {
    const xml = xmlContents.get(ref.rId);
    if (xml) {
      const hf = parseHeaderFooter(xml, isHeader, ref.type, styles, theme, numbering, rels, media);
      byId.set(ref.rId, hf);
    }
  }
  return createHeaderFooterMap(byId);
}
function isEmptyHeaderFooter(hf) {
  if (hf.content.length === 0) {
    return true;
  }
  for (const item of hf.content) {
    if (item.type !== "paragraph") {
      return false;
    }
    if (item.content.length > 0) {
      for (const content of item.content) {
        if (content.type !== "run") {
          return false;
        }
        for (const rc of content.content) {
          if (rc.type === "text" && rc.text.length > 0) {
            return false;
          }
          if (rc.type !== "text") {
            return false;
          }
        }
      }
    }
  }
  return true;
}
function hasPageNumberField(hf) {
  for (const item of hf.content) {
    if (item.type === "paragraph") {
      for (const content of item.content) {
        if ((content.type === "simpleField" || content.type === "complexField") && (content.fieldType === "PAGE" || content.fieldType === "NUMPAGES")) {
          return true;
        }
        if (content.type === "run") {
          for (const rc of content.content) {
            if (rc.type === "fieldChar" && rc.charType === "begin") {
              continue;
            }
          }
        }
      }
    }
  }
  return false;
}
function getHeaderForPage(headers, pageNumber, isFirstPage, hasDifferentFirstPage, hasDifferentOddEven) {
  if (isFirstPage && hasDifferentFirstPage) {
    const firstHeader = headers.get("first");
    if (firstHeader) {
      return firstHeader;
    }
  }
  if (hasDifferentOddEven && pageNumber % 2 === 0) {
    const evenHeader = headers.get("even");
    if (evenHeader) {
      return evenHeader;
    }
  }
  return headers.get("default");
}
function getFooterForPage(footers, pageNumber, isFirstPage, hasDifferentFirstPage, hasDifferentOddEven) {
  if (isFirstPage && hasDifferentFirstPage) {
    const firstFooter = footers.get("first");
    if (firstFooter) {
      return firstFooter;
    }
  }
  if (hasDifferentOddEven && pageNumber % 2 === 0) {
    const evenFooter = footers.get("even");
    if (evenFooter) {
      return evenFooter;
    }
  }
  return footers.get("default");
}
function headerFooterMapToTypeMap(map) {
  const result = new Map;
  for (const hf of map.getAll()) {
    result.set(hf.hdrFtrType, hf);
  }
  return result;
}
function hasImages(hf) {
  for (const item of hf.content) {
    if (item.type === "paragraph") {
      for (const content of item.content) {
        if (content.type === "run") {
          for (const rc of content.content) {
            if (rc.type === "drawing") {
              return true;
            }
          }
        }
      }
    }
  }
  return false;
}
function hasTables(hf) {
  for (const item of hf.content) {
    if (item.type === "table") {
      return true;
    }
  }
  return false;
}
export {
  buildHeaderFooterMap,
  createEmptyHeaderFooterMap,
  getFooterForPage,
  getHeaderForPage,
  hasImages,
  hasPageNumberField,
  hasTables,
  headerFooterMapToTypeMap,
  isEmptyHeaderFooter,
  parseFooter,
  parseFooterReference,
  parseFooterReferences,
  parseHeader,
  parseHeaderFooter,
  parseHeaderReference,
  parseHeaderReferences
};
