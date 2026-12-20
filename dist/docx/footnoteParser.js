// src/docx/footnoteParser.ts
import { PARSE_WARNING_CODES } from "@stll/docx-core/model";
import { markMisplacedAutomaticNoteMarks } from "./automaticNoteMarkImport.js";
import {
  parseFootnoteProperties,
  parseEndnoteProperties
} from "./notePropertiesParser.js";
import { markUnnamedParagraphIds } from "./packageUnnamedParagraphIds.js";
import { parseParagraph } from "./paragraphParser.js";
import { enrichParagraphTextBoxes } from "./paragraphTextBoxEnrichment.js";
import { standalonePreviewLedger } from "./previewBudget.js";
import { captureSdtSiblingMarkers, parseSdtProperties } from "./sdtProperties.js";
import { parseTable } from "./tableParser.js";
import { captureVerbatimXml } from "./verbatimCapture.js";
import {
  findChildren,
  findWordprocessingChild,
  getAttributes,
  getChildElements,
  getLocalName,
  parseXml,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
function parseNoteType(typeAttr) {
  switch (typeAttr) {
    case "separator":
      return "separator";
    case "continuationSeparator":
      return "continuationSeparator";
    case "continuationNotice":
      return "continuationNotice";
    default:
      return "normal";
  }
}
function getNoteAttribute(element, localName) {
  for (const [name, value] of Object.entries(getAttributes(element))) {
    if (getLocalName(name) === localName) {
      return value;
    }
  }
  return null;
}
function parseNoteId(element) {
  const id = getNoteAttribute(element, "id");
  if (id === null) {
    return 0;
  }
  const parsed = Number.parseInt(id, 10);
  return Number.isNaN(parsed) ? 0 : parsed;
}
function parseNoteBlockContent(element, styles, theme, numbering, rels, media, previews) {
  const blocks = [];
  for (const child of getChildElements(element)) {
    const localName = getLocalName(child.name ?? "");
    if (localName === "p") {
      const paragraph = parseParagraph(child, styles, theme, numbering, rels, media, { previews, runConsolidation: "deferred" });
      enrichParagraphTextBoxes(paragraph, child, styles, theme, numbering, rels, media, parseTable, previews);
      blocks.push(paragraph);
    } else if (localName === "tbl") {
      const table = parseTable(child, styles, theme, numbering, rels, media, {
        previews
      });
      if (table) {
        blocks.push(table);
      }
    } else if (localName === "sdt") {
      const sdtPr = findWordprocessingChild(child, "sdtPr");
      const sdtEndPr = findWordprocessingChild(child, "sdtEndPr");
      const sdtContent = findWordprocessingChild(child, "sdtContent");
      const properties = parseSdtProperties(sdtPr, sdtEndPr);
      const captured = captureSdtSiblingMarkers(child);
      if (captured.before.length > 0) {
        properties.rawSdtChildrenBeforeContent = captured.before;
      }
      if (captured.after.length > 0) {
        properties.rawSdtChildrenAfterContent = captured.after;
      }
      blocks.push({
        type: "blockSdt",
        properties,
        content: sdtContent ? parseNoteBlockContent(sdtContent, styles, theme, numbering, rels, media, previews) : []
      });
    } else if (localName === "altChunk" && WORDPROCESSINGML_NAMESPACE_URIS.has(child.namespaceUri ?? "")) {
      blocks.push({ type: "preservedBlock", xml: captureVerbatimXml(child) });
    }
  }
  return blocks;
}
function parseFootnote(element, styles, theme, numbering, rels, media, previews) {
  const id = parseNoteId(element);
  const typeAttr = getNoteAttribute(element, "type");
  const noteType = parseNoteType(typeAttr);
  const content = parseNoteBlockContent(element, styles, theme, numbering, rels, media, previews);
  return {
    type: "footnote",
    id,
    noteType,
    content
  };
}
function parseFootnotes(footnotesXml, styles = null, theme = null, numbering = null, rels = null, media = null, context, previews = standalonePreviewLedger(), unnamedIds) {
  const byId = new Map;
  const footnotes = [];
  if (!footnotesXml) {
    return createFootnoteMap(byId, footnotes);
  }
  const doc = parseXml(footnotesXml);
  markUnnamedParagraphIds(doc, unnamedIds);
  const rootElement = doc.elements?.find((el) => el.type === "element" && getLocalName(el.name ?? "") === "footnotes");
  if (!rootElement) {
    return createFootnoteMap(byId, footnotes);
  }
  const footnoteElements = findChildren(rootElement, "w", "footnote");
  for (const fnEl of footnoteElements) {
    markMisplacedAutomaticNoteMarks({ root: fnEl, note: "footnote", context });
    const footnote = parseFootnote(fnEl, styles, theme, numbering, rels, media, previews);
    if (byId.has(footnote.id)) {
      context?.warn({
        code: PARSE_WARNING_CODES.duplicateNoteId,
        element: "w:footnote",
        at: `w:id ${String(footnote.id)}`
      });
      previews.release(footnote);
      continue;
    }
    byId.set(footnote.id, footnote);
    footnotes.push(footnote);
  }
  return createFootnoteMap(byId, footnotes);
}
function createFootnoteMap(byId, footnotes) {
  return {
    byId,
    footnotes,
    getFootnote(id) {
      return byId.get(id);
    },
    hasFootnote(id) {
      return byId.has(id);
    },
    getNormalFootnotes() {
      return footnotes.filter((fn) => fn.noteType === "normal");
    },
    getSeparator() {
      return footnotes.find((fn) => fn.noteType === "separator");
    },
    getContinuationSeparator() {
      return footnotes.find((fn) => fn.noteType === "continuationSeparator");
    }
  };
}
function parseEndnote(element, styles, theme, numbering, rels, media, previews) {
  const id = parseNoteId(element);
  const typeAttr = getNoteAttribute(element, "type");
  const noteType = parseNoteType(typeAttr);
  const content = parseNoteBlockContent(element, styles, theme, numbering, rels, media, previews);
  return {
    type: "endnote",
    id,
    noteType,
    content
  };
}
function parseEndnotes(endnotesXml, styles = null, theme = null, numbering = null, rels = null, media = null, context, previews = standalonePreviewLedger(), unnamedIds) {
  const byId = new Map;
  const endnotes = [];
  if (!endnotesXml) {
    return createEndnoteMap(byId, endnotes);
  }
  const doc = parseXml(endnotesXml);
  markUnnamedParagraphIds(doc, unnamedIds);
  const rootElement = doc.elements?.find((el) => el.type === "element" && getLocalName(el.name ?? "") === "endnotes");
  if (!rootElement) {
    return createEndnoteMap(byId, endnotes);
  }
  const endnoteElements = findChildren(rootElement, "w", "endnote");
  for (const enEl of endnoteElements) {
    markMisplacedAutomaticNoteMarks({ root: enEl, note: "endnote", context });
    const endnote = parseEndnote(enEl, styles, theme, numbering, rels, media, previews);
    if (byId.has(endnote.id)) {
      context?.warn({
        code: PARSE_WARNING_CODES.duplicateNoteId,
        element: "w:endnote",
        at: `w:id ${String(endnote.id)}`
      });
      previews.release(endnote);
      continue;
    }
    byId.set(endnote.id, endnote);
    endnotes.push(endnote);
  }
  return createEndnoteMap(byId, endnotes);
}
function createEndnoteMap(byId, endnotes) {
  return {
    byId,
    endnotes,
    getEndnote(id) {
      return byId.get(id);
    },
    hasEndnote(id) {
      return byId.has(id);
    },
    getNormalEndnotes() {
      return endnotes.filter((en) => en.noteType === "normal");
    },
    getSeparator() {
      return endnotes.find((en) => en.noteType === "separator");
    },
    getContinuationSeparator() {
      return endnotes.find((en) => en.noteType === "continuationSeparator");
    }
  };
}
function isSeparatorFootnote(footnote) {
  return footnote.noteType === "separator" || footnote.noteType === "continuationSeparator" || footnote.noteType === "continuationNotice";
}
function isSeparatorEndnote(endnote) {
  return endnote.noteType === "separator" || endnote.noteType === "continuationSeparator" || endnote.noteType === "continuationNotice";
}
function createEmptyFootnoteMap() {
  return createFootnoteMap(new Map, []);
}
function createEmptyEndnoteMap() {
  return createEndnoteMap(new Map, []);
}
function mergeFootnoteMaps(...maps) {
  const byId = new Map;
  const footnotes = [];
  for (const map of maps) {
    for (const fn of map.footnotes) {
      if (!byId.has(fn.id)) {
        byId.set(fn.id, fn);
        footnotes.push(fn);
      }
    }
  }
  return createFootnoteMap(byId, footnotes);
}
function mergeEndnoteMaps(...maps) {
  const byId = new Map;
  const endnotes = [];
  for (const map of maps) {
    for (const en of map.endnotes) {
      if (!byId.has(en.id)) {
        byId.set(en.id, en);
        endnotes.push(en);
      }
    }
  }
  return createEndnoteMap(byId, endnotes);
}
export {
  createEmptyEndnoteMap,
  createEmptyFootnoteMap,
  isSeparatorEndnote,
  isSeparatorFootnote,
  mergeEndnoteMaps,
  mergeFootnoteMaps,
  parseEndnoteProperties,
  parseEndnotes,
  parseFootnoteProperties,
  parseFootnotes
};
