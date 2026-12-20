// src/controller/fontReadiness.ts
import { blockPlainText } from "../docx/blockPlainText.js";
import {
  buildDocumentFontFacts
} from "../fonts/documentFontFacts.js";
import {
  buildFontAlternates,
  getFontAlternate
} from "../fonts/fontAlternates.js";
import {
  DEFAULT_FONT_FAMILY,
  isLayoutFontFamily
} from "../layout-engine/measure/measureHelpers.js";
import {
  expectFontFamilyMarkAttrs,
  expectParagraphAttrs,
  expectRunFormattingOverrideMarkAttrs
} from "../prosemirror/attrs/index.js";
import {
  readModel
} from "../types/documentModel.js";
import { parseFontFamilyList, resolveFontFamily } from "../utils/fontResolver.js";
function getDocumentFontSet() {
  if (typeof document === "undefined" || !("fonts" in document)) {
    return null;
  }
  return document.fonts;
}
function readFontSetSignature(fontSet = getDocumentFontSet()) {
  if (!fontSet) {
    return NO_FONT_SET_SIGNATURE;
  }
  let loadedFaces = 0;
  let loadedFaceIdSum = 0;
  for (const face of fontSet) {
    if (face.status !== "loaded" || !isLayoutFontFamily(face.family)) {
      continue;
    }
    loadedFaces += 1;
    loadedFaceIdSum += fontFaceId(face);
  }
  return `${loadedFaces}:${loadedFaceIdSum}`;
}
var NO_FONT_SET_SIGNATURE = "none";
var fontFaceIds = new WeakMap;
var nextFontFaceId = 1;
var fontFaceId = (face) => {
  const known = fontFaceIds.get(face);
  if (known !== undefined) {
    return known;
  }
  const id = nextFontFaceId;
  nextFontFaceId += 1;
  fontFaceIds.set(face, id);
  return id;
};
function watchLayoutFontLoads({
  measuredFontSet,
  relayout,
  fontSet = getDocumentFontSet()
}) {
  if (!fontSet) {
    return () => {
      return;
    };
  }
  const handleLoadingDone = () => {
    const measured = measuredFontSet();
    if (measured === null || measured === readFontSetSignature(fontSet)) {
      return;
    }
    relayout();
  };
  fontSet.addEventListener("loadingdone", handleLoadingDone);
  return () => fontSet.removeEventListener("loadingdone", handleLoadingDone);
}
var INITIAL_LAYOUT_FONT_TIMEOUT_MS = 2000;
var CSS_GENERIC_FONT_FAMILIES = new Set([
  "serif",
  "sans-serif",
  "monospace",
  "cursive",
  "fantasy",
  "system-ui"
]);
var LAYOUT_FONT_DESCRIPTORS = [
  { style: "normal", weight: 400 },
  { style: "italic", weight: 400 },
  { style: "normal", weight: 700 },
  { style: "italic", weight: 700 }
];
var REGULAR_LAYOUT_FONT_DESCRIPTOR = LAYOUT_FONT_DESCRIPTORS[0];
function waitForInitialLayoutFonts(model, pmDoc, fontSet = getDocumentFontSet()) {
  if (!fontSet) {
    return Promise.resolve(true);
  }
  const documentModel = model && readModel(model);
  const { text, sharedText } = collectLayoutProbes(documentModel, pmDoc);
  const { faces, bodyFamilies } = collectLayoutFontPlan(documentModel, pmDoc);
  let timeout;
  const loadFonts = Promise.allSettled(faces.map((face) => fontSet.load(`${face.style} ${face.weight} 16px "${escapeCssFontFamily(face.family)}"`, bodyFamilies.has(face.family.toLowerCase()) ? text : sharedText))).then(() => fontSet.ready).then(() => true);
  return Promise.race([
    loadFonts,
    new Promise((resolve) => {
      timeout = globalThis.setTimeout(() => resolve(false), INITIAL_LAYOUT_FONT_TIMEOUT_MS);
    })
  ]).finally(() => globalThis.clearTimeout(timeout));
}
function collectLayoutText(documentModel, pmDoc) {
  return collectLayoutProbes(documentModel, pmDoc).text;
}
function hasDirectLatinFont(node) {
  const family = readFontFamilyMarkAttrs(node.marks);
  if (!family?.ascii || family.ascii !== family.hAnsi || family.hint || !family.ascii.trim() || family.asciiTheme || family.hAnsiTheme || CSS_GENERIC_FONT_FAMILIES.has(family.ascii.trim().toLowerCase())) {
    return false;
  }
  const override = node.marks.find((mark) => mark.type.name === "runFormattingOverride");
  return override !== undefined && expectRunFormattingOverrideMarkAttrs(override).directFontProperties?.includes("fontFamily") === true;
}
var EXTENDED_LATIN = /[\u0100-\u024f\u1e00-\u1eff]/u;
function collectLayoutProbes(documentModel, pmDoc) {
  const characters = new Set([" "]);
  const seenUnits = new Uint8Array(65536);
  const bodyOnly = 1;
  const shared = 2;
  seenUnits[32] = shared;
  const addText = (text, scope = shared) => {
    for (let index = 0;index < text.length; index += 1) {
      const unit = text.charCodeAt(index);
      if (isHighSurrogate(unit) && isLowSurrogate(text.charCodeAt(index + 1))) {
        characters.add(text.slice(index, index + 2));
        index += 1;
        continue;
      }
      const previous = seenUnits[unit];
      if (unit < 32 || previous === shared || previous === scope) {
        continue;
      }
      seenUnits[unit] = scope;
      characters.add(String.fromCharCode(unit));
    }
  };
  pmDoc.descendants((node) => {
    if (node.isText) {
      const text = node.text ?? "";
      addText(text, EXTENDED_LATIN.test(text) && hasDirectLatinFont(node) ? bodyOnly : shared);
    } else if (node.type.name === "paragraph") {
      addText(expectParagraphAttrs(node).listMarker ?? "");
    }
    return true;
  });
  const documentPackage = documentModel?.package;
  for (const story of [
    ...documentPackage?.headers?.values() ?? [],
    ...documentPackage?.footers?.values() ?? [],
    ...documentPackage?.footnotes ?? [],
    ...documentPackage?.endnotes ?? []
  ]) {
    addText(blockPlainText(story.content));
  }
  const alphabet = Array.from(characters);
  return {
    text: alphabet.join(""),
    sharedText: alphabet.filter((char) => seenUnits[char.charCodeAt(0)] === shared || !EXTENDED_LATIN.test(char)).join("")
  };
}
function collectInitialLayoutFontFamilies(documentModel, pmDoc) {
  return new Set(collectInitialLayoutFontFaces(documentModel, pmDoc).map(({ family }) => family));
}
function collectInitialLayoutFontFaces(documentModel, pmDoc) {
  return collectLayoutFontPlan(documentModel, pmDoc).faces;
}
function collectLayoutFontPlan(documentModel, pmDoc) {
  const faces = new Map;
  const resolution = {
    fontAlternates: buildFontAlternates(documentModel?.package.fontTable),
    documentFontFacts: buildDocumentFontFacts(documentModel?.package.fontTable),
    resolvedFamilies: new Map,
    requested: new Set
  };
  addLayoutFontFamilyFace({
    faces,
    value: DEFAULT_FONT_FAMILY,
    descriptor: REGULAR_LAYOUT_FONT_DESCRIPTOR,
    ...resolution
  });
  for (const family of documentModel?.requiredFonts ?? []) {
    addLayoutFontFamilyFace({
      faces,
      value: family,
      descriptor: REGULAR_LAYOUT_FONT_DESCRIPTOR,
      ...resolution
    });
  }
  addLayoutFontFamilyFace({
    faces,
    value: documentModel?.package.theme?.fontScheme?.majorFont?.latin,
    descriptor: REGULAR_LAYOUT_FONT_DESCRIPTOR,
    ...resolution
  });
  addLayoutFontFamilyFace({
    faces,
    value: documentModel?.package.theme?.fontScheme?.minorFont?.latin,
    descriptor: REGULAR_LAYOUT_FONT_DESCRIPTOR,
    ...resolution
  });
  addTextFormattingFontFaces({
    faces,
    formatting: documentModel?.package.styles?.docDefaults?.rPr,
    resolution
  });
  for (const style of documentModel?.package.styles?.styles ?? []) {
    addTextFormattingFontFaces({ faces, formatting: style.rPr, resolution });
  }
  const bodyFaces = new Map;
  collectProseMirrorFontFaces({
    faces: bodyFaces,
    node: pmDoc,
    inheritedTextFormatting: undefined,
    resolution: { ...resolution, requested: new Set }
  });
  const bodyFamilies = new Set;
  for (const [key, face] of bodyFaces) {
    bodyFamilies.add(face.family.toLowerCase());
    faces.set(key, face);
  }
  return { faces: Array.from(faces.values()), bodyFamilies };
}
function addTextFormattingFontFaces({
  faces,
  formatting,
  resolution
}) {
  const standardDescriptor = layoutDescriptorFromFormatting(formatting);
  const complexScriptDescriptor = layoutDescriptorFromEmphasis(formatting?.boldCs ?? formatting?.bold, formatting?.italicCs ?? formatting?.italic);
  addLayoutFontFamilyFace({
    faces,
    value: formatting?.fontFamily,
    descriptor: standardDescriptor,
    ...resolution,
    complexScriptDescriptor
  });
}
function collectProseMirrorFontFaces({
  faces,
  node,
  inheritedTextFormatting,
  resolution
}) {
  const paragraphDefaults = readParagraphDefaultTextFormatting(node);
  const textFormatting = paragraphDefaults ?? inheritedTextFormatting;
  if (paragraphDefaults) {
    addTextFormattingFontFaces({
      faces,
      formatting: paragraphDefaults,
      resolution
    });
  }
  if (node.type.name === "paragraph") {
    addTextFormattingFontFaces({
      faces,
      formatting: expectParagraphAttrs(node).listMarkerFormatting,
      resolution
    });
  }
  if (node.isText) {
    const descriptor = layoutDescriptorFromFormattingAndMarks(textFormatting, node.marks);
    const markFontFamily = readFontFamilyMarkAttrs(node.marks);
    addLayoutFontFamilyFace({
      faces,
      value: markFontFamily ?? textFormatting?.fontFamily ?? DEFAULT_FONT_FAMILY,
      descriptor,
      ...resolution
    });
  }
  node.forEach((child) => {
    collectProseMirrorFontFaces({
      faces,
      node: child,
      inheritedTextFormatting: textFormatting,
      resolution
    });
  });
}
function readParagraphDefaultTextFormatting(node) {
  return node.type.name === "paragraph" ? expectParagraphAttrs(node).defaultTextFormatting : undefined;
}
function readFontFamilyMarkAttrs(marks) {
  for (const mark of marks) {
    if (mark.type.name === "fontFamily") {
      return expectFontFamilyMarkAttrs(mark);
    }
  }
  return;
}
function layoutDescriptorFromFormatting(formatting) {
  return layoutDescriptorFromEmphasis(formatting?.bold, formatting?.italic);
}
function layoutDescriptorFromEmphasis(bold, italic) {
  return {
    style: italic ? "italic" : "normal",
    weight: bold ? 700 : 400
  };
}
function layoutDescriptorFromFormattingAndMarks(formatting, marks) {
  let bold = formatting?.bold === true;
  let italic = formatting?.italic === true;
  for (const mark of marks) {
    if (mark.type.name === "bold") {
      bold = true;
    }
    if (mark.type.name === "italic") {
      italic = true;
    }
  }
  return {
    style: italic ? "italic" : "normal",
    weight: bold ? 700 : 400
  };
}
function addLayoutFontFamilyFace({
  faces,
  value,
  descriptor,
  complexScriptDescriptor = descriptor,
  ...resolution
}) {
  if (typeof value === "string") {
    addLayoutFontFamilyNameFace({
      faces,
      family: value,
      descriptor,
      ...resolution
    });
    return;
  }
  if (!value || typeof value !== "object") {
    return;
  }
  const fontFamily = value;
  addLayoutFontFamilyFace({
    faces,
    value: fontFamily.ascii,
    descriptor,
    ...resolution
  });
  addLayoutFontFamilyFace({
    faces,
    value: fontFamily.hAnsi,
    descriptor,
    ...resolution
  });
  addLayoutFontFamilyFace({
    faces,
    value: fontFamily.cs,
    descriptor: complexScriptDescriptor,
    ...resolution
  });
  addLayoutFontFamilyFace({
    faces,
    value: fontFamily.eastAsia,
    descriptor,
    ...resolution
  });
}
function addLayoutFontFamilyNameFace({
  faces,
  family,
  descriptor,
  ...resolution
}) {
  const request = `${family}|${descriptor.style}|${descriptor.weight}`;
  if (resolution.requested.has(request)) {
    return;
  }
  resolution.requested.add(request);
  for (const resolved of resolveLayoutFamilies(family, resolution)) {
    addLayoutFontFace(faces, resolved, descriptor);
  }
}
function resolveLayoutFamilies(family, resolution) {
  const known = resolution.resolvedFamilies.get(family);
  if (known !== undefined) {
    return known;
  }
  const normalized = family.trim();
  const resolved = [];
  if (normalized && !CSS_GENERIC_FONT_FAMILIES.has(normalized)) {
    resolved.push(normalized);
    const alternate = getFontAlternate(normalized, resolution.fontAlternates);
    if (alternate) {
      resolved.push(alternate);
    }
    resolved.push(...resolvedStackFamilies({
      family: normalized,
      alternate,
      documentFontFacts: resolution.documentFontFacts
    }));
  }
  resolution.resolvedFamilies.set(family, resolved);
  return resolved;
}
function resolvedStackFamilies({
  family,
  alternate,
  documentFontFacts
}) {
  const { cssFallback } = resolveFontFamily(family, {
    alternateFontName: alternate,
    documentFontFacts
  });
  return parseFontFamilyList(cssFallback).filter((name) => !CSS_GENERIC_FONT_FAMILIES.has(name));
}
function addLayoutFontFace(faces, family, descriptor) {
  faces.set(`${family}|${descriptor.style}|${descriptor.weight}`, {
    family,
    ...descriptor
  });
}
var isHighSurrogate = (unit) => unit >= 55296 && unit <= 56319;
var isLowSurrogate = (unit) => unit >= 56320 && unit <= 57343;
function escapeCssFontFamily(family) {
  return family.replace(/\\/gu, "\\\\").replace(/"/gu, "\\\"");
}
export {
  collectInitialLayoutFontFaces,
  collectInitialLayoutFontFamilies,
  collectLayoutText,
  getDocumentFontSet,
  readFontSetSignature,
  waitForInitialLayoutFonts,
  watchLayoutFontLoads
};
