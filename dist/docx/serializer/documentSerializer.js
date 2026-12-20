// src/docx/serializer/documentSerializer.ts
import { escapeXmlAttribute } from "@stll/docx-core";
import { themeColorToken } from "@stll/docx-core/model";
import { canonicalJson } from "../../utils/canonicalJson.js";
import { getDocumentSourceBaseline } from "../headerFooterVerbatim.js";
import {
  buildDocumentBlockReplay,
  canReplayDocumentSource
} from "../storyBlockReplay.js";
import {
  buildStructuralDocumentPatch
} from "../structuralXmlPatch.js";
import { serializeBlockCustomXml } from "./blockCustomXmlSerializer.js";
import { serializeBlockSdt } from "./blockSdtSerializer.js";
import {
  serializeBookmarkMarker,
  serializeCommentRangeMarker,
  serializeMoveRangeMarker
} from "./markupRangeAttributes.js";
import { serializeParagraph } from "./paragraphSerializer.js";
import {
  serializePartElement
} from "./partNamespaces.js";
import { resetAutoIdCounter } from "./runSerializer.js";
import { serializeSectionProperties } from "./sectionPropertiesSerializer.js";
import { serializeTable } from "./tableSerializer.js";
var DOCUMENT_BASELINE_PREFIXES = [
  "a",
  "wpc",
  "mc",
  "o",
  "pic",
  "r",
  "m",
  "v",
  "wp14",
  "wp",
  "w10",
  "w",
  "w14",
  "w15",
  "w16",
  "w16cex",
  "w16cid",
  "w16sdtdh",
  "w16se",
  "wpg",
  "wps"
];
function serializeBlockContent(block) {
  switch (block.type) {
    case "paragraph":
      return serializeParagraph(block);
    case "table":
      return serializeTable(block, serializeParagraph);
    case "blockSdt":
      return serializeBlockSdt(block, serializeBlockContent);
    case "blockCustomXml":
      return serializeBlockCustomXml(block, serializeBlockContent);
    case "preservedBlock":
      return block.xml;
    case "bookmarkStart":
    case "bookmarkEnd":
      return serializeBookmarkMarker(block);
    case "moveFromRangeStart":
    case "moveFromRangeEnd":
    case "moveToRangeStart":
    case "moveToRangeEnd":
      return serializeMoveRangeMarker(block);
    case "commentRangeStart":
    case "commentRangeEnd":
      return serializeCommentRangeMarker(block);
    default: {
      const unreachable = block;
      return unreachable;
    }
  }
}
function serializeBodyContent(content) {
  return content.map((block) => serializeBlockContent(block)).join("");
}
function serializeDocumentBackground(background) {
  if (background === undefined) {
    return "";
  }
  const attributes = [];
  if (background.color?.auto) {
    attributes.push('w:color="auto"');
  } else if (background.color?.rgb !== undefined) {
    attributes.push(`w:color="${escapeXmlAttribute(background.color.rgb)}"`);
  }
  if (background.themeColor !== undefined) {
    attributes.push(`w:themeColor="${escapeXmlAttribute(themeColorToken(background.themeColor))}"`);
  }
  if (background.themeTint !== undefined) {
    attributes.push(`w:themeTint="${escapeXmlAttribute(background.themeTint)}"`);
  }
  if (background.themeShade !== undefined) {
    attributes.push(`w:themeShade="${escapeXmlAttribute(background.themeShade)}"`);
  }
  const attributeText = attributes.length === 0 ? "" : ` ${attributes.join(" ")}`;
  const drawing = background.drawing?.rawXml;
  return drawing === undefined ? `<w:background${attributeText}/>` : `<w:background${attributeText}>${drawing}</w:background>`;
}
function serializeDocumentBody(body) {
  const parts = [];
  parts.push(serializeBodyContent(body.content));
  if (body.finalSectionProperties) {
    parts.push(serializeSectionProperties(body.finalSectionProperties));
  }
  return parts.join("");
}
var withoutByteOrderMark = (xml) => xml.startsWith("\uFEFF") ? xml.slice(1) : xml;
var replayableDocumentSources = new WeakMap;
function serializeDocument(doc, sourceBindings, source) {
  return serializeDocumentPart(doc, sourceBindings, source).xml;
}
function serializeDocumentPart(doc, sourceBindings, source) {
  resetAutoIdCounter();
  const baseline = source?.bodyAuthority === "canonical" ? getDocumentSourceBaseline(doc) : { type: "missing" };
  const sourceMatches = baseline.type === "captured" && (source?.xml === undefined || withoutByteOrderMark(source.xml) === withoutByteOrderMark(baseline.xml));
  if (baseline.type === "captured" && sourceMatches && JSON.stringify(doc.package.document) === baseline.fingerprint) {
    const unchanged = {
      xml: baseline.xml,
      replay: { source: baseline.xml, splices: [] }
    };
    if (replayableDocumentSources.get(baseline.body) === baseline.xml)
      return unchanged;
    if (canReplayDocumentSource(baseline.xml, baseline.body)) {
      replayableDocumentSources.set(baseline.body, baseline.xml);
      return unchanged;
    }
  }
  const body = serializeDocumentBackground(doc.package.document.background) + `<w:body>${serializeDocumentBody(doc.package.document)}</w:body>`;
  const serializedXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + serializePartElement({
    partPath: "word/document.xml",
    rootName: "w:document",
    baselinePrefixes: DOCUMENT_BASELINE_PREFIXES,
    sourceBindings,
    body
  });
  const generated = { xml: serializedXml, replay: undefined };
  if (baseline.type === "missing")
    return generated;
  if (baseline.type === "captured" && sourceMatches) {
    const current = doc.package.document;
    const currentSection = current.finalSectionProperties;
    if (source?.structuralReplay === "empty-source" && source.xml === baseline.xml && baseline.body.content.length === 0 && baseline.body.background === undefined && current.background === undefined && currentSection !== undefined && current.content.length > 0 && current.content.every(({ type }) => type === "paragraph") && canonicalJson(baseline.body.finalSectionProperties) === canonicalJson(currentSection) && canReplayDocumentSource(baseline.xml, baseline.body)) {
      const structuralPatch = buildStructuralDocumentPatch({
        originalXml: baseline.xml,
        serializedXml,
        changedIds: new Set,
        fragmentValidation: source.fragmentValidation,
        emptySourceParagraphCount: current.content.length
      });
      if (structuralPatch.type === "patched")
        return { xml: structuralPatch.xml, replay: undefined, structuralPatch };
    }
    const replay = buildDocumentBlockReplay({
      sourceXml: baseline.xml,
      baseline: baseline.body,
      current: doc.package.document,
      serializedXml,
      validation: source?.fragmentValidation
    });
    if (replay !== null)
      return replay;
  }
  source?.onDiagnostic?.({
    type: "sourceReplayMismatch",
    part: "word/document.xml"
  });
  return generated;
}
function serializeDocumentBodyElement(body) {
  return `<w:body>${serializeDocumentBody(body)}</w:body>`;
}
function hasDocumentContent(doc) {
  return doc.package.document.content.length > 0;
}
function hasDocumentSections(doc) {
  return (doc.package.document.sections?.length ?? 0) > 0;
}
function hasSectionProperties(doc) {
  return doc.package.document.finalSectionProperties !== undefined;
}
function getDocumentContentCount(doc) {
  return doc.package.document.content.length;
}
function getDocumentParagraphCount(doc) {
  return doc.package.document.content.filter((b) => b.type === "paragraph").length;
}
function getDocumentTableCount(doc) {
  return doc.package.document.content.filter((b) => b.type === "table").length;
}
function createEmptyDocument() {
  return {
    package: {
      document: {
        content: []
      }
    }
  };
}
function createSimpleDocument(paragraphs) {
  return {
    package: {
      document: {
        content: paragraphs.map((p) => ({
          type: "paragraph",
          ...p.styleId ? { formatting: { styleId: p.styleId } } : {},
          content: [
            {
              type: "run",
              content: [{ type: "text", text: p.text }]
            }
          ]
        }))
      }
    }
  };
}
export {
  createEmptyDocument,
  createSimpleDocument,
  getDocumentContentCount,
  getDocumentParagraphCount,
  getDocumentTableCount,
  hasDocumentContent,
  hasDocumentSections,
  hasSectionProperties,
  serializeDocument,
  serializeDocumentBody,
  serializeDocumentBodyElement,
  serializeDocumentPart
};
