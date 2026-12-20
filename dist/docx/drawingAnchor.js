// src/docx/drawingAnchor.ts
import { intAttr } from "./serializer/xmlUtils.js";
import {
  findChildByNamespaceUri,
  getAttribute,
  parseNumericAttribute,
  parseOnOffValue
} from "./xmlParser.js";
var WORDPROCESSING_DRAWING_NAMESPACE_URIS = new Set([
  "http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing",
  "http://purl.oclc.org/ooxml/drawingml/wordprocessingDrawing"
]);
var ANCHOR_FLAGS = {
  useSimplePosition: { spelling: "simplePos", whenUnstated: false },
  locked: { spelling: "locked", whenUnstated: false },
  layoutInCell: { spelling: "layoutInCell", whenUnstated: true },
  allowOverlap: { spelling: "allowOverlap", whenUnstated: true },
  hidden: { spelling: "hidden", whenUnstated: "omit" }
};
var DRAWING_ANCHOR_FLAG_KEYS = Object.keys(ANCHOR_FLAGS);
var DEFAULT_RELATIVE_HEIGHT = 251658240;
var WRAP_DISTANCE_ATTRIBUTES = {
  distT: "distT",
  distB: "distB",
  distL: "distL",
  distR: "distR"
};
var WRAP_DISTANCE_KEYS = Object.keys(WRAP_DISTANCE_ATTRIBUTES);
var parseDrawingAnchor = (anchorEl) => {
  const anchor = {};
  let stated = false;
  for (const key of DRAWING_ANCHOR_FLAG_KEYS) {
    const value = parseOnOffValue(getAttribute(anchorEl, null, ANCHOR_FLAGS[key].spelling));
    if (value !== undefined) {
      anchor[key] = value;
      stated = true;
    }
  }
  const relativeHeight = parseNumericAttribute(anchorEl, null, "relativeHeight");
  if (relativeHeight !== undefined) {
    anchor.relativeHeight = relativeHeight;
    stated = true;
  }
  const simplePosEl = findChildByNamespaceUri(anchorEl, WORDPROCESSING_DRAWING_NAMESPACE_URIS, "simplePos");
  const x = parseNumericAttribute(simplePosEl, null, "x");
  const y = parseNumericAttribute(simplePosEl, null, "y");
  if (x !== undefined && y !== undefined) {
    anchor.simplePosition = { x, y };
    stated = true;
  }
  return stated ? anchor : undefined;
};
var resolveWrapDistances = (wrap) => {
  const slots = wrap?.distanceSlots;
  const unmoved = slots !== undefined && WRAP_DISTANCE_KEYS.every((key) => wrap?.[key] === (slots.wrapChild?.[key] ?? slots.drawing?.[key]));
  if (unmoved) {
    return { drawing: slots.drawing ?? {}, wrapChild: slots.wrapChild ?? {} };
  }
  const drawing = {};
  for (const key of WRAP_DISTANCE_KEYS) {
    const value = wrap?.[key];
    if (value !== undefined) {
      drawing[key] = value;
    }
  }
  return { drawing, wrapChild: {} };
};
var EFFECT_EXTENT_SIDES = [
  "left",
  "top",
  "right",
  "bottom"
];
var sameEffectExtent = (left, right) => EFFECT_EXTENT_SIDES.every((side) => (left?.[side] ?? 0) === (right?.[side] ?? 0));
var resolveEffectExtents = (wrap, effective) => {
  const slots = wrap?.effectExtentSlots;
  if (slots === undefined || !sameEffectExtent(effective, slots.drawing)) {
    return { drawing: effective, wrapChild: undefined };
  }
  return { drawing: slots.drawing, wrapChild: slots.wrapChild };
};
var serializeEffectExtent = (extent) => `<wp:effectExtent l="${intAttr(extent?.left ?? 0)}" t="${intAttr(extent?.top ?? 0)}" r="${intAttr(extent?.right ?? 0)}" b="${intAttr(extent?.bottom ?? 0)}"/>`;
var serializeWrapDistances = (distances) => {
  const attrs = WRAP_DISTANCE_KEYS.flatMap((key) => {
    const value = distances[key];
    return value === undefined ? [] : [`${WRAP_DISTANCE_ATTRIBUTES[key]}="${intAttr(value)}"`];
  });
  return attrs.length > 0 ? ` ${attrs.join(" ")}` : "";
};
var serializeWrapDistanceAttributes = (wrap) => serializeWrapDistances(resolveWrapDistances(wrap).drawing);
var serializeInlineAttributes = (wrap) => serializeWrapDistanceAttributes(wrap);
var serializeAnchorAttributes = ({
  anchor,
  wrap,
  behindDoc
}) => {
  const attrs = [];
  for (const key of DRAWING_ANCHOR_FLAG_KEYS) {
    const { spelling, whenUnstated } = ANCHOR_FLAGS[key];
    const stated = anchor?.[key] ?? whenUnstated;
    if (stated !== "omit") {
      attrs.push(`${spelling}="${stated ? "1" : "0"}"`);
    }
    if (key === "useSimplePosition") {
      attrs.push(`relativeHeight="${intAttr(anchor?.relativeHeight ?? DEFAULT_RELATIVE_HEIGHT)}"`);
      attrs.push(`behindDoc="${behindDoc ? "1" : "0"}"`);
    }
  }
  return `${serializeWrapDistanceAttributes(wrap)} ${attrs.join(" ")}`;
};
var serializeSimplePos = (anchor) => {
  const { x, y } = anchor?.simplePosition ?? { x: 0, y: 0 };
  return `<wp:simplePos x="${intAttr(x)}" y="${intAttr(y)}"/>`;
};
export {
  DRAWING_ANCHOR_FLAG_KEYS,
  WORDPROCESSING_DRAWING_NAMESPACE_URIS,
  parseDrawingAnchor,
  resolveEffectExtents,
  resolveWrapDistances,
  serializeAnchorAttributes,
  serializeEffectExtent,
  serializeInlineAttributes,
  serializeSimplePos,
  serializeWrapDistanceAttributes,
  serializeWrapDistances
};
