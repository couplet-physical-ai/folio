// src/docx/groupDrawingParser.ts
import { escapeXmlAttribute, escapeXmlText } from "@stll/docx-core";
import { contentHash128 } from "../layout-engine/measure/contentHash.js";
import { paintedImageSrc } from "../utils/sanitizeImageSrc.js";
import { sliceText } from "../utils/sliceText.js";
import { emuToPixels } from "../utils/units.js";
import {
  collectGroupTextBoxes,
  findDrawingGroup,
  isNestedGroup,
  readTransform
} from "./drawingGroupChildren.js";
import { parseImage, resolveImageData } from "./imageParser.js";
import {
  findAllDeep,
  findChildByLocalName,
  findChildrenByLocalName,
  getAttribute,
  getChildElements,
  getLocalName,
  getTextContent,
  parseNumericAttribute
} from "./xmlParser.js";
var HEX_COLOR = /^[0-9A-Fa-f]{6}$/u;
var DEFAULT_TEXT_COLOR = "000000";
var DEFAULT_FONT_HALF_POINTS = 22;
var DEFAULT_LINE_WIDTH_EMU = 9525;
var HALF_POINT_TO_EMU = 6350;
var MAX_GROUP_SHAPES = 256;
var MAX_GROUP_DEPTH = 16;
var CROP_SCALE = 1e5;
var MAX_PATH_COMMANDS = 1e4;
var MAX_TEXT_CHARACTERS = 20000;
var MAX_SVG_CHARACTERS = 1e6;
var NON_RENDERING_GROUP_CHILDREN = new Set([
  "bg",
  "whole",
  "cNvGrpSpPr",
  "grpSpPr",
  "extLst"
]);
var numericAttr = (element, name) => {
  const direct = parseNumericAttribute(element, null, name);
  if (direct !== undefined) {
    return direct;
  }
  const wordValue = getAttribute(element, "w", name);
  if (!wordValue) {
    return 0;
  }
  const parsed = Number.parseInt(wordValue, 10);
  return Number.isNaN(parsed) ? 0 : parsed;
};
var childTransform = (wsp) => {
  const spPr = findChildByLocalName(wsp, "spPr");
  const xfrm = findChildByLocalName(spPr, "xfrm");
  const off = findChildByLocalName(xfrm, "off");
  const ext = findChildByLocalName(xfrm, "ext");
  return {
    x: numericAttr(off, "x"),
    y: numericAttr(off, "y"),
    width: numericAttr(ext, "cx"),
    height: numericAttr(ext, "cy")
  };
};
var colorFrom = (parent, fallback) => {
  if (parent && getLocalName(parent.name ?? "") === "color") {
    const value = getAttribute(parent, "w", "val");
    if (value && HEX_COLOR.test(value)) {
      return value.toUpperCase();
    }
  }
  if (findChildByLocalName(parent, "noFill")) {
    return "none";
  }
  const solidFill = findChildByLocalName(parent, "solidFill");
  const srgb = findChildByLocalName(solidFill, "srgbClr");
  const referencedSrgb = findChildByLocalName(parent, "srgbClr");
  const value = getAttribute(srgb ?? referencedSrgb, null, "val");
  if (value && HEX_COLOR.test(value)) {
    return value.toUpperCase();
  }
  return fallback;
};
var wrapLine = (line, maxCharacters) => {
  const words = line.trim().split(/\s+/u);
  const lines = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (current && candidate.length > maxCharacters) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines;
};
var pathData = (path) => {
  const commands = [];
  for (const command of path.elements ?? []) {
    if (commands.length >= MAX_PATH_COMMANDS) {
      break;
    }
    if (command.type !== "element") {
      continue;
    }
    const point = findChildByLocalName(command, "pt");
    const x = numericAttr(point, "x");
    const y = numericAttr(point, "y");
    const name = command.name?.split(":").at(-1);
    if (name === "moveTo") {
      commands.push(`M ${x} ${y}`);
    } else if (name === "lnTo") {
      commands.push(`L ${x} ${y}`);
    } else if (name === "quadBezTo") {
      const points = findChildrenByLocalName(command, "pt");
      if (points.length >= 2) {
        commands.push(`Q ${numericAttr(points[0] ?? null, "x")} ${numericAttr(points[0] ?? null, "y")} ${numericAttr(points[1] ?? null, "x")} ${numericAttr(points[1] ?? null, "y")}`);
      }
    } else if (name === "cubicBezTo") {
      const points = findChildrenByLocalName(command, "pt");
      if (points.length >= 3) {
        commands.push(`C ${numericAttr(points[0] ?? null, "x")} ${numericAttr(points[0] ?? null, "y")} ${numericAttr(points[1] ?? null, "x")} ${numericAttr(points[1] ?? null, "y")} ${numericAttr(points[2] ?? null, "x")} ${numericAttr(points[2] ?? null, "y")}`);
      }
    } else if (name === "close") {
      commands.push("Z");
    }
  }
  return commands.join(" ");
};
var withChildTransform = (element, piece) => {
  if (!piece) {
    return piece;
  }
  const spPr = findChildByLocalName(element, "spPr");
  const transform = readTransform(findChildByLocalName(spPr, "xfrm"));
  return wrapTransformed(transform, piece);
};
var wrapTransformed = (transform, piece) => {
  if (transform.rotation === 0 && !transform.flipH && !transform.flipV) {
    return piece;
  }
  const centerX = transform.x + transform.width / 2;
  const centerY = transform.y + transform.height / 2;
  const operations = [];
  if (transform.rotation !== 0) {
    operations.push(`rotate(${transform.rotation} ${centerX} ${centerY})`);
  }
  if (transform.flipH || transform.flipV) {
    operations.push(`translate(${centerX} ${centerY}) scale(${transform.flipH ? -1 : 1} ${transform.flipV ? -1 : 1}) translate(${-centerX} ${-centerY})`);
  }
  return `<g transform="${operations.join(" ")}">${piece}</g>`;
};
var renderGeometry = (wsp, unitScale) => {
  const { x, y, width, height } = childTransform(wsp);
  const spPr = findChildByLocalName(wsp, "spPr");
  const style = findChildByLocalName(wsp, "style");
  const styleStroke = colorFrom(findChildByLocalName(style, "lnRef"), "none");
  const fill = colorFrom(spPr, "none");
  const line = findChildByLocalName(spPr, "ln");
  const stroke = colorFrom(line, styleStroke);
  const strokeWidth = (line ? parseNumericAttribute(line, null, "w") ?? DEFAULT_LINE_WIDTH_EMU : 0) / unitScale;
  const strokeColor = stroke === "none" ? "none" : `#${stroke}`;
  if (width <= 0 || height <= 0) {
    if (width < 0 || height < 0 || width === 0 && height === 0 || strokeColor === "none") {
      return "";
    }
    return `<line x1="${x}" y1="${y}" x2="${x + width}" y2="${y + height}" stroke="${strokeColor}" stroke-width="${strokeWidth}"/>`;
  }
  const paths = findAllDeep(findChildByLocalName(spPr, "custGeom"), "a", "path");
  if (paths.length === 0) {
    return `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill === "none" ? "none" : `#${fill}`}" stroke="${strokeColor}" stroke-width="${strokeWidth}"/>`;
  }
  return paths.map((path) => {
    const viewWidth = numericAttr(path, "w") || width;
    const viewHeight = numericAttr(path, "h") || height;
    const d = pathData(path);
    if (!d) {
      return "";
    }
    return `<path d="${d}" transform="translate(${x} ${y}) scale(${width / viewWidth} ${height / viewHeight})" fill="${fill === "none" ? "none" : `#${fill}`}" stroke="${strokeColor}" stroke-width="${strokeWidth}"/>`;
  }).join("");
};
var renderTextBox = (wsp, unitScale) => {
  const { x, y, width, height } = childTransform(wsp);
  if (width <= 0 || height <= 0) {
    return "";
  }
  const paragraphs = findAllDeep(wsp, "w", "p");
  const firstSize = findAllDeep(wsp, "w", "sz").at(0);
  const halfPoints = numericAttr(firstSize ?? null, "val") || DEFAULT_FONT_HALF_POINTS;
  const color = colorFrom(findAllDeep(wsp, "w", "color").at(0) ?? null, DEFAULT_TEXT_COLOR);
  const fontSize = halfPoints * HALF_POINT_TO_EMU / unitScale;
  const maxCharacters = Math.max(1, Math.floor(width / (fontSize * 0.38)));
  const lines = paragraphs.flatMap((paragraph) => wrapLine(sliceText({
    text: getTextContent(paragraph),
    units: "codeUnits",
    end: MAX_TEXT_CHARACTERS
  }), maxCharacters)).map(escapeXmlText);
  if (lines.length === 0) {
    return "";
  }
  const lineHeight = fontSize * 1.15;
  const svgFontSize = 1000;
  const scale = fontSize / svgFontSize;
  const lineStep = lineHeight / fontSize * svgFontSize;
  const tspans = lines.map((line, index) => `<tspan x="0" dy="${index === 0 ? 0 : lineStep}">${line}</tspan>`).join("");
  return `<text x="0" y="${svgFontSize}" transform="translate(${x} ${y}) scale(${scale})" font-family="Arial, sans-serif" font-size="${svgFontSize}" fill="#${color}">${tspans}</text>`;
};
var renderPicture = (picture, index, rels, media) => {
  const { x, y, width, height } = childTransform(picture);
  if (width <= 0 || height <= 0) {
    return "";
  }
  const blipFill = findChildByLocalName(picture, "blipFill");
  const blip = findChildByLocalName(blipFill, "blip");
  const rId = getAttribute(blip, "r", "embed") ?? getAttribute(blip, "r", "link") ?? undefined;
  const { src } = resolveImageData(rId, rels, media);
  if (!src) {
    return "";
  }
  const sourceRect = findChildByLocalName(blipFill, "srcRect");
  const left = Math.max(0, numericAttr(sourceRect, "l")) / CROP_SCALE;
  const top = Math.max(0, numericAttr(sourceRect, "t")) / CROP_SCALE;
  const right = Math.max(0, numericAttr(sourceRect, "r")) / CROP_SCALE;
  const bottom = Math.max(0, numericAttr(sourceRect, "b")) / CROP_SCALE;
  const visibleWidth = 1 - left - right;
  const visibleHeight = 1 - top - bottom;
  if (visibleWidth <= 0 || visibleHeight <= 0) {
    return "";
  }
  const imageX = x - width * left / visibleWidth;
  const imageY = y - height * top / visibleHeight;
  const imageWidth = width / visibleWidth;
  const imageHeight = height / visibleHeight;
  const painted = paintedImageSrc(src);
  const standsFor = painted === src ? "" : ` data-folio-source="${contentHash128(src)}"`;
  const image = `<image x="${imageX}" y="${imageY}" width="${imageWidth}" height="${imageHeight}" href="${escapeXmlAttribute(painted)}"${standsFor} preserveAspectRatio="none"/>`;
  if (left === 0 && top === 0 && right === 0 && bottom === 0) {
    return image;
  }
  const clipId = `group-picture-${index}`;
  return `<defs><clipPath id="${clipId}"><rect x="${x}" y="${y}" width="${width}" height="${height}"/></clipPath></defs><g clip-path="url(#${clipId})">${image}</g>`;
};
var effectiveRootTransform = (group, width, height) => {
  const authored = readTransform(findChildByLocalName(findChildByLocalName(group, "grpSpPr"), "xfrm"));
  return {
    ...authored,
    width: authored.width > 0 ? authored.width : width,
    height: authored.height > 0 ? authored.height : height,
    childWidth: authored.childWidth > 0 ? authored.childWidth : width,
    childHeight: authored.childHeight > 0 ? authored.childHeight : height
  };
};
var nestedGroupTransform = (transform) => {
  const scaleX = transform.childWidth > 0 ? transform.width / transform.childWidth : 1;
  const scaleY = transform.childHeight > 0 ? transform.height / transform.childHeight : 1;
  return `translate(${transform.x} ${transform.y}) scale(${scaleX} ${scaleY}) translate(${-transform.childX} ${-transform.childY})`;
};
var averageScale = (scale) => (scale.x + scale.y) / 2 || 1;
var canvasFrame = (group, width, height) => {
  const fill = colorFrom(findChildByLocalName(group, "bg"), "none");
  const line = findChildByLocalName(findChildByLocalName(group, "whole"), "ln");
  const stroke = colorFrom(line, "none");
  if (fill === "none" && stroke === "none") {
    return "";
  }
  const strokeWidth = parseNumericAttribute(line, null, "w") ?? DEFAULT_LINE_WIDTH_EMU;
  return `<rect x="0" y="0" width="${width}" height="${height}" fill="${fill === "none" ? "none" : `#${fill}`}" stroke="${stroke === "none" ? "none" : `#${stroke}`}" stroke-width="${strokeWidth}"/>`;
};
var createSvg = (group, width, height, rels, media, hostedTextBoxes) => {
  let total = 0;
  let shapes = 0;
  let serial = 0;
  const render = (container, scale, depth) => {
    let content = "";
    for (const child of getChildElements(container)) {
      const index = serial;
      serial += 1;
      if (shapes >= MAX_GROUP_SHAPES) {
        break;
      }
      const localName = getLocalName(child.name ?? "");
      let piece;
      if (localName === "pic") {
        shapes += 1;
        piece = withChildTransform(child, renderPicture(child, index, rels, media));
      } else if (localName === "wsp") {
        shapes += 1;
        if (hostedTextBoxes.has(child)) {
          continue;
        }
        const unitScale = averageScale(scale);
        piece = withChildTransform(child, findChildByLocalName(child, "txbx") ? `${renderGeometry(child, unitScale)}${renderTextBox(child, unitScale)}` : renderGeometry(child, unitScale));
      } else if (isNestedGroup(child) && depth < MAX_GROUP_DEPTH) {
        const transform = readTransform(findChildByLocalName(findChildByLocalName(child, "grpSpPr"), "xfrm"));
        const scaleX = transform.childWidth > 0 ? transform.width / transform.childWidth : 1;
        const scaleY = transform.childHeight > 0 ? transform.height / transform.childHeight : 1;
        const nested = render(child, { x: scale.x * scaleX, y: scale.y * scaleY }, depth + 1);
        if (nested === null) {
          return null;
        }
        piece = nested ? wrapTransformed(transform, `<g transform="${nestedGroupTransform(transform)}">${nested}</g>`) : "";
        total -= nested.length;
      } else if (NON_RENDERING_GROUP_CHILDREN.has(localName)) {
        continue;
      } else {
        return null;
      }
      content += piece;
      total += piece.length;
      if (total > MAX_SVG_CHARACTERS) {
        return null;
      }
    }
    return content;
  };
  const root = effectiveRootTransform(group, width, height);
  const frame = canvasFrame(group, width, height);
  const content = render(group, { x: root.width / root.childWidth, y: root.height / root.childHeight }, 0);
  const hasOnlyFrame = shapes === 0 && frame !== "";
  if (content === null || !content && !hasOnlyFrame && hostedTextBoxes.size === 0) {
    return null;
  }
  const transformed = content ? wrapTransformed(root, `<g transform="${nestedGroupTransform(root)}">${content}</g>`) : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" data-folio-preview="wpGroup" viewBox="0 0 ${width} ${height}" width="${emuToPixels(width)}" height="${emuToPixels(height)}">${frame}${transformed}</svg>`;
};
var hostsTextBoxes = (image) => {
  const position = image.position;
  return image.wrap.type !== "inline" && image.anchor?.useSimplePosition !== true && position !== undefined && position.horizontal.alignment === undefined && position.horizontal.posOffset !== undefined && position.vertical.alignment === undefined && position.vertical.posOffset !== undefined;
};
var hostedTextBoxes = (group, image) => {
  const { width, height } = image.size;
  const root = effectiveRootTransform(group, width, height);
  return hostsTextBoxes(image) && root.rotation === 0 && !root.flipH && !root.flipV ? collectGroupTextBoxes(group, width, height) : [];
};
var hostedTextBoxFrames = new WeakMap;
var groupPreviewTextBoxes = (image) => hostedTextBoxFrames.get(image);
var isGroupDrawing = (drawing) => findDrawingGroup(drawing) !== undefined;
var parseGroupDrawing = (drawing, previews, rels, media) => {
  const group = findDrawingGroup(drawing);
  if (!group) {
    return null;
  }
  const image = parseImage(drawing, undefined, undefined);
  if (!image || image.size.width <= 0 || image.size.height <= 0) {
    return null;
  }
  const hosted = hostedTextBoxes(group, image);
  const svg = createSvg(group, image.size.width, image.size.height, rels, media, new Set(hosted.map(({ wsp }) => wsp)));
  if (!svg || svg.length > MAX_SVG_CHARACTERS) {
    return null;
  }
  const {
    rId: _rId,
    src: _src,
    mimeType: _mimeType,
    filename: _filename,
    ...frame
  } = image;
  const preview = previews.svgImage("wpGroup", svg, frame);
  if (hosted.length > 0) {
    hostedTextBoxFrames.set(preview, hosted);
  }
  return preview;
};
export {
  groupPreviewTextBoxes,
  isGroupDrawing,
  parseGroupDrawing
};
