// src/docx/watermarkParser.ts
import { parseAnchorBehindDoc } from "./drawingUtils.js";
import { captureVerbatimXml } from "./verbatimCapture.js";
import { resolveVmlNamedColor } from "./vmlNamedColors.js";
import {
  cloneWithXmlnsDeclarations,
  collectXmlnsDeclarations,
  findChild,
  findChildren,
  findDeep,
  getAttribute,
  getLocalName,
  getTextContent
} from "./xmlParser.js";
var VML_TEXT_WATERMARK_SHAPETYPE = "#_x0000_t136";
var VML_PICTURE_WATERMARK_ID_PREFIX = "WordPictureWatermark";
function isWatermarkShape(shape) {
  const shapeType = getAttribute(shape, null, "type") ?? "";
  if (shapeType === VML_TEXT_WATERMARK_SHAPETYPE) {
    return true;
  }
  const shapeId = getAttribute(shape, null, "id") ?? "";
  return shapeId.startsWith(VML_PICTURE_WATERMARK_ID_PREFIX);
}
function parseWatermark(header) {
  const headerXmlns = collectXmlnsDeclarations(header);
  for (const shape of collectVmlShapesWithContent(header)) {
    const watermark = readVmlWatermark(shape);
    if (watermark) {
      const hosting = findEnclosingParagraph(header, shape);
      if (hosting) {
        return {
          watermark,
          rawParagraphXml: captureVerbatimXml(cloneWithXmlnsDeclarations(hosting, headerXmlns)),
          hostingParagraph: hosting,
          blockIndex: blockIndexOf(header, hosting)
        };
      }
    }
  }
  for (const anchor of collectDrawingMlBehindContentAnchors(header)) {
    const watermark = readDrawingMlTextWatermark(anchor);
    if (watermark) {
      const hosting = findEnclosingParagraph(header, anchor);
      if (hosting) {
        return {
          watermark,
          rawParagraphXml: captureVerbatimXml(cloneWithXmlnsDeclarations(hosting, headerXmlns)),
          hostingParagraph: hosting,
          blockIndex: blockIndexOf(header, hosting)
        };
      }
    }
  }
  return;
}
function blockIndexOf(header, target) {
  let blockIdx = 0;
  for (const child of header.elements ?? []) {
    if (child === target) {
      return blockIdx;
    }
    if (child.type !== "element") {
      continue;
    }
    const local = getLocalName(child.name ?? "");
    if (local === "p" || local === "tbl" || local === "sdt") {
      blockIdx++;
    }
  }
  return 0;
}
function findEnclosingParagraph(header, target) {
  for (const child of header.elements ?? []) {
    if (child.type !== "element" || !child.name) {
      continue;
    }
    if (getLocalName(child.name) !== "p") {
      continue;
    }
    if (containsElement(child, target) && isWatermarkOnlyParagraph(child)) {
      return child;
    }
  }
  return null;
}
function isWatermarkOnlyParagraph(paragraph) {
  const counts = countParagraphShapeAndBodyContent(paragraph);
  if (counts.bodyContentCount > 0) {
    return false;
  }
  return counts.shapeCount <= 1;
}
function countParagraphShapeAndBodyContent(paragraph) {
  let shapeCount = 0;
  let bodyContentCount = 0;
  const walkParagraph = (root, insidePropertyContainer) => {
    for (const child of root.elements ?? []) {
      if (child.type !== "element") {
        continue;
      }
      const local = getLocalName(child.name ?? "");
      if (local === "pict" || local === "drawing") {
        shapeCount++;
        continue;
      }
      const childInsidePropertyContainer = insidePropertyContainer || isWordprocessingPropertyContainer(local);
      if (!childInsidePropertyContainer && !isWatermarkParagraphWrapper(local)) {
        bodyContentCount++;
      }
      walkParagraph(child, childInsidePropertyContainer);
    }
  };
  walkParagraph(paragraph, false);
  return { shapeCount, bodyContentCount };
}
function isWordprocessingPropertyContainer(localName) {
  return localName.endsWith("Pr");
}
function isWatermarkParagraphWrapper(localName) {
  return localName === "r";
}
function containsElement(root, target) {
  if (root === target) {
    return true;
  }
  for (const child of root.elements ?? []) {
    if (child.type !== "element") {
      continue;
    }
    if (containsElement(child, target)) {
      return true;
    }
  }
  return false;
}
function collectVmlShapesWithContent(header) {
  const out = [];
  for (const pict of collectByLocalName(header, "pict")) {
    for (const shape of findChildren(pict, "v", "shape")) {
      if (findChild(shape, "v", "textpath") || findChild(shape, "v", "imagedata")) {
        out.push(shape);
      }
    }
  }
  return out;
}
function readVmlWatermark(shape) {
  const textpath = findChild(shape, "v", "textpath");
  if (textpath) {
    return readVmlTextWatermark(shape, textpath);
  }
  const imagedata = findChild(shape, "v", "imagedata");
  if (imagedata) {
    return readVmlPictureWatermark(shape, imagedata);
  }
  return null;
}
function readVmlTextWatermark(shape, textpath) {
  const text = getAttribute(textpath, null, "string") ?? "";
  if (text.length === 0) {
    return null;
  }
  const shapeStyle = getAttribute(shape, null, "style") ?? "";
  const shapeType = getAttribute(shape, null, "type") ?? "";
  if (shapeType !== VML_TEXT_WATERMARK_SHAPETYPE) {
    return null;
  }
  const textpathStyle = getAttribute(textpath, null, "style") ?? "";
  const font = parseInlineStyle(textpathStyle, "font-family");
  const color = readVmlFillColor(shape);
  const rotation = parseInlineStyleNumber(shapeStyle, "rotation");
  const opacity = readVmlFillOpacity(shape);
  const watermark = { kind: "text", text };
  if (font !== undefined) {
    watermark.font = stripQuotes(font);
  }
  if (color !== undefined) {
    watermark.color = color;
  }
  if (opacity !== undefined) {
    watermark.opacity = opacity;
  }
  if (rotation !== undefined) {
    watermark.diagonal = rotation === 315 || rotation === -45;
  }
  return watermark;
}
function readVmlPictureWatermark(shape, imagedata) {
  const shapeId = getAttribute(shape, null, "id") ?? "";
  if (!shapeId.startsWith(VML_PICTURE_WATERMARK_ID_PREFIX)) {
    return null;
  }
  const imageRId = getAttribute(imagedata, "r", "id") ?? getAttribute(imagedata, null, "id");
  if (!imageRId) {
    return null;
  }
  const watermark = { kind: "picture", imageRId };
  const scale = readVmlPictureWatermarkScale(shape);
  if (scale !== undefined) {
    watermark.scale = scale;
  }
  const { widthPt, heightPt } = readVmlPictureWatermarkDimensions(shape);
  if (widthPt !== undefined) {
    watermark.widthPt = widthPt;
  }
  if (heightPt !== undefined) {
    watermark.heightPt = heightPt;
  }
  if (!readVmlPictureWatermarkHasWashout(imagedata)) {
    watermark.washout = false;
  }
  return watermark;
}
var PICTURE_WATERMARK_DEFAULT_WIDTH_PT = 415;
var PICTURE_WATERMARK_DEFAULT_HEIGHT_PT = 207;
var PICTURE_WATERMARK_SCALE_EPSILON = 0.01;
var PICTURE_WATERMARK_WASHOUT_GAIN = "19661f";
var PICTURE_WATERMARK_WASHOUT_BLACKLEVEL = "22938f";
function readVmlPictureWatermarkScale(shape) {
  const shapeStyle = getAttribute(shape, null, "style") ?? "";
  const widthPt = parseInlineStyleLengthPt(shapeStyle, "width");
  const heightPt = parseInlineStyleLengthPt(shapeStyle, "height");
  if (widthPt === undefined && heightPt === undefined) {
    return;
  }
  const widthScale = widthPt !== undefined ? widthPt / PICTURE_WATERMARK_DEFAULT_WIDTH_PT : undefined;
  const heightScale = heightPt !== undefined ? heightPt / PICTURE_WATERMARK_DEFAULT_HEIGHT_PT : undefined;
  if (widthScale !== undefined && heightScale !== undefined) {
    if (Math.abs(widthScale - heightScale) > PICTURE_WATERMARK_SCALE_EPSILON) {
      return;
    }
    return widthScale;
  }
  return widthScale ?? heightScale;
}
function readVmlPictureWatermarkDimensions(shape) {
  const shapeStyle = getAttribute(shape, null, "style") ?? "";
  return {
    widthPt: parseInlineStyleLengthPt(shapeStyle, "width"),
    heightPt: parseInlineStyleLengthPt(shapeStyle, "height")
  };
}
function readVmlPictureWatermarkHasWashout(imagedata) {
  return getAttribute(imagedata, null, "gain") === PICTURE_WATERMARK_WASHOUT_GAIN && getAttribute(imagedata, null, "blacklevel") === PICTURE_WATERMARK_WASHOUT_BLACKLEVEL;
}
function readVmlFillOpacity(shape) {
  const fill = findChild(shape, "v", "fill");
  if (!fill) {
    return;
  }
  const raw = getAttribute(fill, null, "opacity");
  if (!raw) {
    return;
  }
  if (raw.endsWith("f")) {
    const fixed = Number.parseFloat(raw.slice(0, -1));
    if (!Number.isFinite(fixed)) {
      return;
    }
    return Math.max(0, Math.min(1, fixed / 65536));
  }
  const decimal = Number.parseFloat(raw);
  if (!Number.isFinite(decimal)) {
    return;
  }
  return Math.max(0, Math.min(1, decimal));
}
function readVmlFillColor(shape) {
  const raw = getAttribute(shape, null, "fillcolor");
  if (!raw) {
    return;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return;
  }
  const namedColor = resolveVmlNamedColor(trimmed);
  if (namedColor !== undefined) {
    return namedColor;
  }
  if (trimmed.toLowerCase() === "auto")
    return "auto";
  const rgb = /^#?([a-f0-9]{3}(?:[a-f0-9]{3})?)$/iu.exec(trimmed);
  return rgb?.[1]?.toUpperCase();
}
function collectDrawingMlBehindContentAnchors(header) {
  const out = [];
  for (const drawing of collectByLocalName(header, "drawing")) {
    const anchor = findDeep(drawing, "wp", "anchor");
    if (!anchor) {
      continue;
    }
    if (parseAnchorBehindDoc(anchor)) {
      out.push(anchor);
    }
  }
  return out;
}
function readDrawingMlTextWatermark(anchor) {
  const text = readDrawingMlTextBody(anchor);
  if (!text) {
    return;
  }
  const font = readDrawingMlFontFamily(anchor);
  const watermark = { kind: "text", text };
  if (font !== undefined) {
    watermark.font = font;
  }
  return watermark;
}
function readDrawingMlTextBody(anchor) {
  const txBody = findDeep(anchor, "a", "txBody");
  if (!txBody) {
    return null;
  }
  const parts = [];
  for (const p of findChildren(txBody, "a", "p")) {
    for (const r of findChildren(p, "a", "r")) {
      const t = findChild(r, "a", "t");
      if (t) {
        parts.push(getTextContent(t));
      }
    }
  }
  const joined = parts.join("");
  return joined.length > 0 ? joined : null;
}
function readDrawingMlFontFamily(anchor) {
  const latin = findDeep(anchor, "a", "latin");
  if (!latin) {
    return;
  }
  const typeface = getAttribute(latin, null, "typeface");
  return typeface ?? undefined;
}
function collectByLocalName(root, localName) {
  const out = [];
  walk(root, (el) => {
    if (getLocalName(el.name ?? "") === localName) {
      out.push(el);
    }
  });
  return out;
}
function walk(root, visit) {
  for (const child of root.elements ?? []) {
    if (child.type !== "element") {
      continue;
    }
    visit(child);
    walk(child, visit);
  }
}
function parseInlineStyle(style, key) {
  const lowerKey = key.toLowerCase();
  for (const part of style.split(";")) {
    const colonIdx = part.indexOf(":");
    if (colonIdx === -1) {
      continue;
    }
    if (part.slice(0, colonIdx).trim().toLowerCase() === lowerKey) {
      return part.slice(colonIdx + 1).trim();
    }
  }
  return;
}
function parseInlineStyleNumber(style, key) {
  const raw = parseInlineStyle(style, key);
  if (raw === undefined) {
    return;
  }
  const num = Number.parseFloat(raw);
  return Number.isFinite(num) ? num : undefined;
}
var CSS_LENGTH_RE = /^(?<amount>[+-]?(?:\d+|\d*\.\d+))(?<unit>pt|in|cm|mm|px)?$/iu;
function parseInlineStyleLengthPt(style, key) {
  const raw = parseInlineStyle(style, key);
  if (raw === undefined) {
    return;
  }
  const match = CSS_LENGTH_RE.exec(raw.trim());
  const amountText = match?.groups?.["amount"];
  if (amountText === undefined) {
    return;
  }
  const amount = Number.parseFloat(amountText);
  if (!Number.isFinite(amount) || amount <= 0) {
    return;
  }
  const unit = match?.groups?.["unit"]?.toLowerCase() ?? "pt";
  if (unit === "pt") {
    return amount;
  }
  if (unit === "in") {
    return amount * 72;
  }
  if (unit === "cm") {
    return amount * 72 / 2.54;
  }
  if (unit === "mm") {
    return amount * 72 / 25.4;
  }
  if (unit === "px") {
    return amount * 0.75;
  }
  return;
}
function stripQuotes(value) {
  let primary = value;
  const commaIdx = primary.indexOf(",");
  if (commaIdx !== -1) {
    primary = primary.slice(0, commaIdx).trim();
  }
  const matchedDouble = primary.startsWith('"') && primary.endsWith('"');
  const matchedSingle = primary.startsWith("'") && primary.endsWith("'");
  if (primary.length >= 2 && (matchedDouble || matchedSingle)) {
    return primary.slice(1, -1);
  }
  return primary;
}
export {
  isWatermarkShape,
  parseWatermark
};
