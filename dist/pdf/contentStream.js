// src/pdf/contentStream.ts
import { panic } from "better-result";
import { formatCoefficient, formatNumber } from "./objects.js";
var TEXT_RENDER_MODE = {
  fill: 0,
  stroke: 1,
  fillThenStroke: 2
};
var COLOR_MAX = 255;
var colorComponents = (color) => `${formatNumber(color.r / COLOR_MAX)} ${formatNumber(color.g / COLOR_MAX)} ${formatNumber(color.b / COLOR_MAX)}`;
var glyphHex = (glyphId) => {
  if (!Number.isInteger(glyphId) || glyphId < 0 || glyphId > 65535) {
    panic(`glyph id outside Identity-H's two-byte range: ${String(glyphId)}`);
  }
  return glyphId.toString(16).padStart(4, "0").toUpperCase();
};
var LINE_CAP = { butt: 0, round: 1, square: 2 };
var LINE_JOIN = { miter: 0, round: 1, bevel: 2 };
var createContentStream = () => {
  const parts = [];
  const line = (text) => {
    parts.push({ kind: "literal", text: `${text}
` });
  };
  const use = (resource, suffix) => {
    parts.push(resource, { kind: "literal", text: `${suffix}
` });
  };
  return {
    save: () => line("q"),
    restore: () => line("Q"),
    concat: ([a, b, c, d, e, f]) => line(`${[a, b, c, d].map(formatCoefficient).join(" ")} ${formatNumber(e)} ${formatNumber(f)} cm`),
    setFillColor: (color) => line(`${colorComponents(color)} rg`),
    setStrokeColor: (color) => line(`${colorComponents(color)} RG`),
    setLineWidth: (widthPx) => line(`${formatNumber(widthPx)} w`),
    setDash: (pattern, phasePx) => line(`[${pattern.map(formatNumber).join(" ")}] ${formatNumber(phasePx)} d`),
    setAlpha: (alpha) => use({ kind: "extGState", alpha }, " gs"),
    appendRect: (xPx, yPx, widthPx, heightPx) => line(`${formatNumber(xPx)} ${formatNumber(yPx)} ${formatNumber(widthPx)} ${formatNumber(heightPx)} re`),
    moveTo: (xPx, yPx) => line(`${formatNumber(xPx)} ${formatNumber(yPx)} m`),
    lineTo: (xPx, yPx) => line(`${formatNumber(xPx)} ${formatNumber(yPx)} l`),
    curveTo: (control1, control2, end) => line(`${[control1, control2, end].map(({ xPx, yPx }) => `${formatNumber(xPx)} ${formatNumber(yPx)}`).join(" ")} c`),
    closePath: () => line("h"),
    setLineCap: (cap) => line(`${String(LINE_CAP[cap])} J`),
    setLineJoin: (join) => line(`${String(LINE_JOIN[join])} j`),
    setMiterLimit: (limit) => line(`${formatNumber(limit)} M`),
    fill: (rule = "nonzero") => line(rule === "evenodd" ? "f*" : "f"),
    stroke: () => line("S"),
    clipToCurrentPath: (rule = "nonzero") => line(rule === "evenodd" ? "W* n" : "W n"),
    beginText: () => line("BT"),
    endText: () => line("ET"),
    setFont: (resourceIndex, sizePx) => use({ kind: "font", resourceIndex }, ` ${formatNumber(sizePx)} Tf`),
    setTextRenderMode: (mode) => line(`${String(mode)} Tr`),
    setTextMatrix: (matrix) => line(`${matrix.map(formatNumber).join(" ")} Tm`),
    showGlyphs: (glyphs) => {
      let body = "";
      let pending = "";
      for (const { glyphId, adjustment } of glyphs) {
        pending += glyphHex(glyphId);
        const formatted = formatNumber(adjustment);
        if (formatted !== "0") {
          body += `<${pending}>${formatted}`;
          pending = "";
        }
      }
      if (pending !== "") {
        body += `<${pending}>`;
      }
      line(`[${body}] TJ`);
    },
    showBytes: (bytes) => {
      let text = "";
      for (const byte of bytes) {
        if (byte === 40 || byte === 41 || byte === 92) {
          text += `\\${String.fromCharCode(byte)}`;
        } else if (byte < 32 || byte > 126) {
          text += `\\${byte.toString(8).padStart(3, "0")}`;
        } else {
          text += String.fromCharCode(byte);
        }
      }
      line(`(${text}) Tj`);
    },
    drawImage: (imageIndex) => use({ kind: "image", imageIndex }, " Do"),
    parts: () => parts
  };
};
var collectResources = (parts) => {
  const fonts = new Set;
  const images = new Set;
  const alphas = new Set;
  for (const part of parts) {
    switch (part.kind) {
      case "literal":
        break;
      case "font":
        fonts.add(part.resourceIndex);
        break;
      case "image":
        images.add(part.imageIndex);
        break;
      case "extGState":
        alphas.add(formatNumber(part.alpha));
        break;
      default: {
        const unreachable = part;
        panic(`unhandled content part: ${JSON.stringify(unreachable)}`);
      }
    }
  }
  const numberNames = (keys, prefix) => new Map([...keys].sort((left, right) => left - right).map((key, index) => [key, `${prefix}${String(index + 1)}`]));
  return {
    fontNames: numberNames(fonts, "F"),
    imageNames: numberNames(images, "Im"),
    extGStateNames: new Map([...alphas].sort((left, right) => Number(left) - Number(right)).map((key, index) => [key, `GS${String(index + 1)}`]))
  };
};
var renderContentStream = (parts, resources) => {
  let out = "";
  for (const part of parts) {
    switch (part.kind) {
      case "literal":
        out += part.text;
        break;
      case "font":
        out += `/${resources.fontNames.get(part.resourceIndex) ?? panic("unnamed font resource")}`;
        break;
      case "image":
        out += `/${resources.imageNames.get(part.imageIndex) ?? panic("unnamed image resource")}`;
        break;
      case "extGState":
        out += `/${resources.extGStateNames.get(formatNumber(part.alpha)) ?? panic("unnamed graphics state")}`;
        break;
      default: {
        const unreachable = part;
        panic(`unhandled content part: ${JSON.stringify(unreachable)}`);
      }
    }
  }
  return out;
};
export {
  TEXT_RENDER_MODE,
  collectResources,
  createContentStream,
  renderContentStream
};
