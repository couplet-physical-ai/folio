// src/docx/drawingUtils.ts
import {
  isPresetLineDashVal,
  isSchemeColorValue,
  PARSE_WARNING_CODES,
  presetLineDashFrom,
  THEME_COLOR_BY_SCHEME_COLOR_VALUE,
  themeColorSlot
} from "@stll/docx-core/model";
import { WORDPROCESSING_DRAWING_NAMESPACE_URIS } from "./drawingAnchor.js";
import {
  ImageHorizontalAlignmentSchema,
  ImageHorizontalRelativeToSchema,
  ImageVerticalAlignmentSchema,
  ImageVerticalRelativeToSchema,
  ImageWrapTextSchema,
  narrowEnum
} from "./parserEnums.js";
import { captureVerbatimXml } from "./verbatimCapture.js";
import {
  findChildByLocalName,
  findChildByNamespaceUri,
  findChildrenByLocalName,
  getAttribute,
  getChildElements,
  getLocalName,
  getNamespaceUri,
  getTextContent,
  parseNumericAttribute,
  parseOnOffValue
} from "./xmlParser.js";
var schemeColorToThemeColor = (value) => isSchemeColorValue(value) ? THEME_COLOR_BY_SCHEME_COLOR_VALUE[value] ?? undefined : undefined;
var HEX_COLOR_RE = /^[0-9A-Fa-f]{6}$/u;
function isHexColor(val) {
  return typeof val === "string" && HEX_COLOR_RE.test(val);
}
var PRESET_COLORS = {
  black: "000000",
  white: "FFFFFF",
  red: "FF0000",
  green: "00FF00",
  blue: "0000FF",
  yellow: "FFFF00",
  cyan: "00FFFF",
  magenta: "FF00FF"
};
function applyColorModifiers(color, element) {
  const children = getChildElements(element);
  const shade = children.find((el) => el.name === "a:shade");
  if (shade) {
    const val = getAttribute(shade, null, "val");
    if (val) {
      color.themeShade = Math.round(Number.parseInt(val, 10) / 1e5 * 255).toString(16).padStart(2, "0").toUpperCase();
    }
  }
  const tint = children.find((el) => el.name === "a:tint");
  if (tint) {
    const val = getAttribute(tint, null, "val");
    if (val) {
      color.themeTint = Math.round(Number.parseInt(val, 10) / 1e5 * 255).toString(16).padStart(2, "0").toUpperCase();
    }
  }
  return color;
}
function parseColorElement(element) {
  if (!element) {
    return;
  }
  const children = getChildElements(element);
  const srgbClr = children.find((el) => el.name === "a:srgbClr");
  if (srgbClr) {
    const val = getAttribute(srgbClr, null, "val");
    if (isHexColor(val)) {
      return applyColorModifiers({ rgb: val.toUpperCase() }, srgbClr);
    }
  }
  const schemeClr = children.find((el) => el.name === "a:schemeClr");
  if (schemeClr) {
    const themeColor = schemeColorToThemeColor(getAttribute(schemeClr, null, "val") ?? "");
    if (themeColor !== undefined) {
      return applyColorModifiers({ themeColor }, schemeClr);
    }
  }
  const sysClr = children.find((el) => el.name === "a:sysClr");
  if (sysClr) {
    const lastClr = getAttribute(sysClr, null, "lastClr");
    return { rgb: isHexColor(lastClr) ? lastClr.toUpperCase() : "000000" };
  }
  const prstClr = children.find((el) => el.name === "a:prstClr");
  if (prstClr) {
    const val = getAttribute(prstClr, null, "val");
    if (val && PRESET_COLORS[val]) {
      return { rgb: PRESET_COLORS[val] };
    }
  }
  return;
}
function parseFill(spPr) {
  if (!spPr) {
    return;
  }
  if (findChildByLocalName(spPr, "noFill")) {
    return { type: "none" };
  }
  const solidFill = findChildByLocalName(spPr, "solidFill");
  if (solidFill) {
    const color = parseColorElement(solidFill);
    return color !== undefined ? { type: "solid", color } : { type: "solid" };
  }
  const gradientFill = findChildByLocalName(spPr, "gradFill");
  if (gradientFill) {
    return parseGradientFill(gradientFill);
  }
  return;
}
function parseGradientFill(gradientFill) {
  let type = "linear";
  let angle;
  let scaled;
  const linear = findChildByLocalName(gradientFill, "lin");
  if (linear) {
    const authoredAngle = getAttribute(linear, null, "ang");
    if (authoredAngle) {
      const parsedAngle = Number.parseInt(authoredAngle, 10);
      angle = Number.isNaN(parsedAngle) ? undefined : parsedAngle / 60000;
    }
    scaled = parseOnOffValue(getAttribute(linear, null, "scaled"), undefined, "a:lin@scaled");
  }
  const path = findChildByLocalName(gradientFill, "path");
  if (path) {
    const pathType = getAttribute(path, null, "path");
    if (pathType === "circle") {
      type = "radial";
    } else if (pathType === "rect") {
      type = "rectangular";
    } else {
      type = "path";
    }
  }
  const stops = [];
  const stopList = findChildByLocalName(gradientFill, "gsLst");
  if (stopList) {
    for (const stop of findChildrenByLocalName(stopList, "gs")) {
      const authoredPosition = getAttribute(stop, null, "pos");
      const parsedPosition = authoredPosition ? Number.parseInt(authoredPosition, 10) : 0;
      const color = parseColorElement(stop);
      if (color) {
        stops.push({
          position: Number.isNaN(parsedPosition) ? 0 : parsedPosition,
          color
        });
      }
    }
  }
  return {
    type: "gradient",
    rawXml: captureVerbatimXml(gradientFill),
    gradient: {
      type,
      ...angle !== undefined ? { angle } : {},
      ...scaled !== undefined ? { scaled } : {},
      stops
    }
  };
}
function parseOutline(spPr, context) {
  const ln = spPr ? findChildByLocalName(spPr, "ln") : null;
  if (!ln) {
    return;
  }
  if (findChildByLocalName(ln, "noFill")) {
    return;
  }
  const outline = {
    rawXml: captureVerbatimXml(ln)
  };
  const w = getAttribute(ln, null, "w");
  if (w) {
    const parsed = Number.parseInt(w, 10);
    if (!Number.isNaN(parsed)) {
      outline.width = parsed;
    }
  }
  const cap = getAttribute(ln, null, "cap");
  if (cap === "flat") {
    outline.cap = "flat";
  } else if (cap === "rnd") {
    outline.cap = "round";
  } else if (cap === "sq") {
    outline.cap = "square";
  }
  if (findChildByLocalName(ln, "bevel")) {
    outline.join = "bevel";
  } else if (findChildByLocalName(ln, "round")) {
    outline.join = "round";
  } else if (findChildByLocalName(ln, "miter")) {
    outline.join = "miter";
  }
  const solidFill = findChildByLocalName(ln, "solidFill");
  if (solidFill) {
    const color = parseColorElement(solidFill);
    if (color !== undefined) {
      outline.color = color;
    }
  }
  const prstDash = findChildByLocalName(ln, "prstDash");
  const rawDash = prstDash ? getAttribute(prstDash, null, "val") : null;
  if (rawDash) {
    if (!isPresetLineDashVal(rawDash)) {
      context?.warn({
        code: PARSE_WARNING_CODES.outlineDashOutsideEnum,
        element: prstDash?.name ?? "a:prstDash",
        value: rawDash
      });
    }
    outline.dash = presetLineDashFrom(rawDash);
  }
  const headEnd = findChildByLocalName(ln, "headEnd");
  if (headEnd) {
    outline.headEnd = parseLineEnd(headEnd);
  }
  const tailEnd = findChildByLocalName(ln, "tailEnd");
  if (tailEnd) {
    outline.tailEnd = parseLineEnd(tailEnd);
  }
  return outline;
}
var LINE_END_TYPES = [
  "none",
  "triangle",
  "stealth",
  "diamond",
  "oval",
  "arrow"
];
function parseLineEnd(element) {
  const authoredType = getAttribute(element, null, "type");
  const type = LINE_END_TYPES.find((allowed) => allowed === authoredType);
  const authoredWidth = getAttribute(element, null, "w");
  const authoredLength = getAttribute(element, null, "len");
  const width = authoredWidth === "sm" || authoredWidth === "med" || authoredWidth === "lg" ? authoredWidth : undefined;
  const length = authoredLength === "sm" || authoredLength === "med" || authoredLength === "lg" ? authoredLength : undefined;
  return {
    ...type !== undefined ? { type } : {},
    ...width !== undefined ? { width } : {},
    ...length !== undefined ? { length } : {}
  };
}
var findDrawingChild = (parent, localName) => findChildByNamespaceUri(parent, WORDPROCESSING_DRAWING_NAMESPACE_URIS, localName);
function parsePositionH(posH) {
  if (!posH) {
    return;
  }
  const relativeTo = narrowEnum(getAttribute(posH, null, "relativeFrom"), ImageHorizontalRelativeToSchema) ?? "column";
  const alignEl = findDrawingChild(posH, "align");
  if (alignEl) {
    const text = getTextContent(alignEl);
    const alignment = narrowEnum(text, ImageHorizontalAlignmentSchema);
    if (alignment) {
      return { relativeTo, alignment };
    }
  }
  const posOffsetEl = findDrawingChild(posH, "posOffset");
  if (posOffsetEl) {
    const text = getTextContent(posOffsetEl);
    const posOffset = Number.parseInt(text, 10);
    return {
      relativeTo,
      posOffset: Number.isNaN(posOffset) ? 0 : posOffset
    };
  }
  return { relativeTo, posOffset: 0 };
}
function parsePositionV(posV) {
  if (!posV) {
    return;
  }
  const relativeTo = narrowEnum(getAttribute(posV, null, "relativeFrom"), ImageVerticalRelativeToSchema) ?? "paragraph";
  const alignEl = findDrawingChild(posV, "align");
  if (alignEl) {
    const text = getTextContent(alignEl);
    const alignment = narrowEnum(text, ImageVerticalAlignmentSchema);
    if (alignment) {
      return { relativeTo, alignment };
    }
  }
  const posOffsetEl = findDrawingChild(posV, "posOffset");
  if (posOffsetEl) {
    const text = getTextContent(posOffsetEl);
    const posOffset = Number.parseInt(text, 10);
    return {
      relativeTo,
      posOffset: Number.isNaN(posOffset) ? 0 : posOffset
    };
  }
  return { relativeTo, posOffset: 0 };
}
function parseAnchorPosition(anchor) {
  const positionH = findDrawingChild(anchor, "positionH");
  const positionV = findDrawingChild(anchor, "positionV");
  return {
    horizontal: parsePositionH(positionH) ?? {
      relativeTo: "column",
      posOffset: 0
    },
    vertical: parsePositionV(positionV) ?? {
      relativeTo: "paragraph",
      posOffset: 0
    }
  };
}
var WRAP_ELEMENT_LOCAL_NAMES = {
  wrapNone: "inFront",
  wrapSquare: "square",
  wrapTight: "tight",
  wrapThrough: "through",
  wrapTopAndBottom: "topAndBottom"
};
function findWrapElement(anchor) {
  for (const child of getChildElements(anchor)) {
    if (getLocalName(child.name) in WRAP_ELEMENT_LOCAL_NAMES && WORDPROCESSING_DRAWING_NAMESPACE_URIS.has(getNamespaceUri(child) ?? "")) {
      return child;
    }
  }
  return null;
}
var WRAP_DISTANCE_KEYS = ["distT", "distB", "distL", "distR"];
var parseWrapDistances = (el) => {
  if (!el) {
    return;
  }
  const distances = {};
  let stated = false;
  for (const key of WRAP_DISTANCE_KEYS) {
    const value = parseNumericAttribute(el, null, key);
    if (value !== undefined) {
      distances[key] = value;
      stated = true;
    }
  }
  return stated ? distances : undefined;
};
var wrapDistanceSlots = (drawing, wrapChild) => drawing === undefined && wrapChild === undefined ? undefined : {
  ...drawing === undefined ? {} : { drawing },
  ...wrapChild === undefined ? {} : { wrapChild }
};
var parseEffectExtent = (el) => el === null ? undefined : {
  left: parseNumericAttribute(el, null, "l") ?? 0,
  top: parseNumericAttribute(el, null, "t") ?? 0,
  right: parseNumericAttribute(el, null, "r") ?? 0,
  bottom: parseNumericAttribute(el, null, "b") ?? 0
};
var parseDrawingEffectExtent = (el) => {
  const extent = parseEffectExtent(el);
  if (extent === undefined) {
    return;
  }
  return extent.left === 0 && extent.top === 0 && extent.right === 0 && extent.bottom === 0 ? undefined : extent;
};
var effectExtentSlots = (drawing, wrapChild) => drawing === undefined && wrapChild === undefined ? undefined : {
  ...drawing === undefined ? {} : { drawing },
  ...wrapChild === undefined ? {} : { wrapChild }
};
function parseInlineWrap(inlineEl) {
  const wrap = { type: "inline" };
  const drawing = parseWrapDistances(inlineEl);
  for (const key of WRAP_DISTANCE_KEYS) {
    const value = drawing?.[key];
    if (value !== undefined) {
      wrap[key] = value;
    }
  }
  const slots = wrapDistanceSlots(drawing, undefined);
  if (slots !== undefined) {
    wrap.distanceSlots = slots;
  }
  const extents = effectExtentSlots(parseDrawingEffectExtent(findDrawingChild(inlineEl, "effectExtent")), undefined);
  if (extents !== undefined) {
    wrap.effectExtentSlots = extents;
  }
  return wrap;
}
var parseWrapPolygonPoint = (el) => {
  const x = parseNumericAttribute(el, null, "x");
  const y = parseNumericAttribute(el, null, "y");
  return x === undefined || y === undefined ? undefined : { x, y };
};
var parseWrapPolygon = (wrapEl) => {
  const polygonEl = findDrawingChild(wrapEl, "wrapPolygon");
  if (!polygonEl) {
    return;
  }
  const startEl = findDrawingChild(polygonEl, "start");
  const start = parseWrapPolygonPoint(startEl);
  if (start === undefined) {
    return;
  }
  const lineTo = getChildElements(polygonEl).filter((child) => getLocalName(child.name) === "lineTo" && WORDPROCESSING_DRAWING_NAMESPACE_URIS.has(getNamespaceUri(child) ?? "")).flatMap((child) => {
    const point = parseWrapPolygonPoint(child);
    return point === undefined ? [] : [point];
  });
  const edited = parseOnOffValue(getAttribute(polygonEl, null, "edited"));
  return {
    ...edited === undefined ? {} : { edited },
    start,
    lineTo
  };
};
function parseWrapElement({
  wrapEl,
  behindDoc,
  anchorDistances,
  anchorEffectExtent
}) {
  const drawingDistances = anchorDistances !== undefined && WRAP_DISTANCE_KEYS.some((key) => anchorDistances[key] != null) ? anchorDistances : undefined;
  if (!wrapEl) {
    const wrap = { type: behindDoc ? "behind" : "inFront" };
    for (const key of WRAP_DISTANCE_KEYS) {
      const value = drawingDistances?.[key];
      if (value !== undefined) {
        wrap[key] = value;
      }
    }
    const slots = wrapDistanceSlots(drawingDistances, undefined);
    if (slots !== undefined) {
      wrap.distanceSlots = slots;
    }
    const extents = effectExtentSlots(anchorEffectExtent, undefined);
    if (extents !== undefined) {
      wrap.effectExtentSlots = extents;
    }
    return wrap;
  }
  const named = WRAP_ELEMENT_LOCAL_NAMES[getLocalName(wrapEl.name)] ?? "square";
  const type = named === "inFront" && behindDoc ? "behind" : named;
  const wrap = { type };
  const wrapText = narrowEnum(getAttribute(wrapEl, null, "wrapText"), ImageWrapTextSchema);
  if (wrapText) {
    wrap.wrapText = wrapText;
  }
  const wrapChildDistances = parseWrapDistances(wrapEl);
  for (const key of WRAP_DISTANCE_KEYS) {
    const value = wrapChildDistances?.[key] ?? drawingDistances?.[key];
    if (value !== undefined) {
      wrap[key] = value;
    }
  }
  const slots = wrapDistanceSlots(drawingDistances, wrapChildDistances);
  if (slots !== undefined) {
    wrap.distanceSlots = slots;
  }
  const extents = effectExtentSlots(anchorEffectExtent, parseEffectExtent(findDrawingChild(wrapEl, "effectExtent")));
  if (extents !== undefined) {
    wrap.effectExtentSlots = extents;
  }
  const polygon = parseWrapPolygon(wrapEl);
  if (polygon !== undefined) {
    wrap.polygon = polygon;
  }
  return wrap;
}
function parseAnchorBehindDoc(anchor) {
  return parseOnOffValue(getAttribute(anchor, null, "behindDoc")) ?? false;
}
function parseAnchorWrap(anchor) {
  const anchorDistances = parseWrapDistances(anchor);
  const anchorEffectExtent = parseDrawingEffectExtent(findDrawingChild(anchor, "effectExtent"));
  return parseWrapElement({
    wrapEl: findWrapElement(anchor),
    behindDoc: parseAnchorBehindDoc(anchor),
    ...anchorDistances === undefined ? {} : { anchorDistances },
    ...anchorEffectExtent === undefined ? {} : { anchorEffectExtent }
  });
}
var DEFAULT_THEME_COLOR_HEX = {
  accent1: "5B9BD5",
  accent2: "ED7D31",
  accent3: "A5A5A5",
  accent4: "FFC000",
  accent5: "4472C4",
  accent6: "70AD47",
  dk1: "000000",
  lt1: "FFFFFF",
  dk2: "1F497D",
  lt2: "EEECE1",
  hlink: "0563C1",
  folHlink: "954F72"
};
function resolveColorValueToHex(color) {
  if (!color) {
    return;
  }
  if (color.rgb) {
    return `#${color.rgb}`;
  }
  if (color.themeColor) {
    const slot = themeColorSlot(color.themeColor);
    return `#${slot === undefined ? "000000" : DEFAULT_THEME_COLOR_HEX[slot]}`;
  }
  return;
}
export {
  findWrapElement,
  parseAnchorBehindDoc,
  parseAnchorPosition,
  parseAnchorWrap,
  parseColorElement,
  parseDrawingEffectExtent,
  parseEffectExtent,
  parseFill,
  parseInlineWrap,
  parseOutline,
  parsePositionH,
  parsePositionV,
  parseWrapElement,
  resolveColorValueToHex
};
