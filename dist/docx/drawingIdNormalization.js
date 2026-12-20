// src/docx/drawingIdNormalization.ts
import { panic } from "better-result";
import {
  assertValidOoxmlNumericId,
  isValidOoxmlNumericId
} from "@stll/docx-core";
import { isNewDataUrlDrawing } from "./newImage.js";
import {
  visitDocxParagraphs,
  visitParagraphRuns
} from "./paragraphTraversal.js";
import { toTransitionalNamespaceUri } from "./transitionalSpelling.js";
import { captureVerbatimXml } from "./verbatimCapture.js";
import {
  getLocalName,
  getNamespaceUri,
  NAMESPACES,
  OOXML_NAMESPACE_SCOPE,
  parseXml
} from "./xmlParser.js";
var GENERATED_DRAWING_ID_START = 1e5;
var isDetachedRawDrawing = (drawing) => drawing?.rawXml !== undefined && isNewDataUrlDrawing(drawing);
var reassignRawDrawingId = ({
  xml,
  id
}) => {
  const root = parseXml(xml, OOXML_NAMESPACE_SCOPE);
  let foundDocPr = false;
  const visit = (element) => {
    if (toTransitionalNamespaceUri(getNamespaceUri(element) ?? "") === NAMESPACES.wp && getLocalName(element.name) === "docPr" || toTransitionalNamespaceUri(getNamespaceUri(element) ?? "") === NAMESPACES.pic && getLocalName(element.name) === "cNvPr") {
      for (const name of Object.keys(element.attributes ?? {})) {
        if (getLocalName(name) === "id" && element.attributes) {
          element.attributes[name] = id;
          if (toTransitionalNamespaceUri(getNamespaceUri(element) ?? "") === NAMESPACES.wp && getLocalName(element.name) === "docPr")
            foundDocPr = true;
        }
      }
    }
    for (const child of element.elements ?? [])
      visit(child);
  };
  visit(root);
  return foundDocPr ? (root.elements ?? []).map(captureVerbatimXml).join("") : null;
};
var drawingXmlWithoutIdentity = (xml) => reassignRawDrawingId({ xml, id: "0" }) ?? xml;
var needsGeneratedId = ({ id }) => id === undefined || !isValidOoxmlNumericId(id, "unsigned32");
var RAW_DRAWING_ID = /<(?:[\w.-]+:)?docPr\s(?:[^>]*?\s)?id="(?<id>\d+)"/gu;
var usedDrawingIds = (surfaces) => {
  const used = new Set;
  const add = ({ id }) => {
    if (id !== undefined && isValidOoxmlNumericId(id, "unsigned32"))
      used.add(Number(id));
  };
  visitDocxParagraphs(surfaces, (paragraph) => {
    visitParagraphRuns(paragraph, (run) => {
      for (const content of run.content) {
        if (content.type === "shape")
          add(content.shape);
        if (content.type !== "drawing")
          continue;
        add(content.image);
        for (const match of content.rawXml?.matchAll(RAW_DRAWING_ID) ?? [])
          used.add(Number(match.groups?.["id"]));
      }
    });
  });
  return used;
};
var takeDrawingId = (used) => {
  let id = GENERATED_DRAWING_ID_START;
  while (used.has(id))
    id += 1;
  assertValidOoxmlNumericId({
    value: id,
    domain: "unsigned32",
    partPath: "drawing normalization",
    elementName: "docPr",
    attributeName: "id"
  });
  used.add(id);
  return String(id);
};
var withDrawingId = (drawing, id) => ({
  ...drawing,
  image: { ...drawing.image, id },
  ...drawing.rawXml === undefined ? {} : {
    rawXml: reassignRawDrawingId({ xml: drawing.rawXml, id }) ?? drawing.rawXml
  }
});
var normalizeDrawingIds = (surfaces) => {
  const entries = [];
  visitDocxParagraphs(surfaces, (paragraph) => {
    visitParagraphRuns(paragraph, (run) => {
      for (const content of run.content) {
        if (content.type === "shape") {
          entries.push({ drawing: content.shape, generateWhenMissing: true });
          continue;
        }
        if (content.type === "drawing") {
          entries.push({
            drawing: content.image,
            generateWhenMissing: content.rawXml === undefined,
            ...content.rawXml !== undefined ? { rawDrawing: content } : {}
          });
        }
      }
    });
  });
  const usedIds = new Set(entries.flatMap(({ drawing, rawDrawing }) => needsGeneratedId(drawing) || isDetachedRawDrawing(rawDrawing) ? [] : [Number(drawing.id)]));
  let nextId = GENERATED_DRAWING_ID_START;
  for (const { drawing, generateWhenMissing } of entries) {
    if (!generateWhenMissing || !needsGeneratedId(drawing)) {
      continue;
    }
    while (usedIds.has(nextId)) {
      nextId += 1;
    }
    assertValidOoxmlNumericId({
      value: nextId,
      domain: "unsigned32",
      partPath: "drawing normalization",
      elementName: "docPr",
      attributeName: "id"
    });
    drawing.id = String(nextId);
    usedIds.add(nextId);
    nextId += 1;
  }
  for (const { drawing, rawDrawing } of entries) {
    if (!isDetachedRawDrawing(rawDrawing)) {
      continue;
    }
    if (!needsGeneratedId(drawing) && !usedIds.has(Number(drawing.id))) {
      usedIds.add(Number(drawing.id));
      continue;
    }
    while (usedIds.has(nextId)) {
      nextId += 1;
    }
    assertValidOoxmlNumericId({
      value: nextId,
      domain: "unsigned32",
      partPath: "drawing normalization",
      elementName: "docPr",
      attributeName: "id"
    });
    const sourceXml = rawDrawing.rawXml;
    if (sourceXml === undefined) {
      panic("Detached raw drawing must retain its XML.");
    }
    const rawXml = reassignRawDrawingId({ xml: sourceXml, id: String(nextId) });
    if (rawXml === null) {
      panic("Detached raw drawing must contain wp:docPr.");
    }
    drawing.id = String(nextId);
    rawDrawing.rawXml = rawXml;
    usedIds.add(nextId);
    nextId += 1;
  }
};
export {
  drawingXmlWithoutIdentity,
  normalizeDrawingIds,
  takeDrawingId,
  usedDrawingIds,
  withDrawingId
};
