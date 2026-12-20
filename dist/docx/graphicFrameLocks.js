// src/docx/graphicFrameLocks.ts
import { findChild, getAttribute, parseOnOffValue } from "./xmlParser.js";
var GRAPHIC_FRAME_LOCK_ATTRIBUTES = {
  noGrp: "noGrp",
  noDrilldown: "noDrilldown",
  noSelect: "noSelect",
  noChangeAspect: "noChangeAspect",
  noMove: "noMove",
  noResize: "noResize"
};
var isGraphicFrameLockKey = (key) => key in GRAPHIC_FRAME_LOCK_ATTRIBUTES;
var GRAPHIC_FRAME_LOCK_KEYS = Object.keys(GRAPHIC_FRAME_LOCK_ATTRIBUTES).filter(isGraphicFrameLockKey);
var DRAWINGML_NAMESPACE = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"';
var parseGraphicFrameLocks = (parent) => {
  const locksEl = findChild(findChild(parent, "wp", "cNvGraphicFramePr"), "a", "graphicFrameLocks");
  if (!locksEl) {
    return;
  }
  const locks = {};
  let present = false;
  for (const key of GRAPHIC_FRAME_LOCK_KEYS) {
    const value = parseOnOffValue(getAttribute(locksEl, null, GRAPHIC_FRAME_LOCK_ATTRIBUTES[key]));
    if (value !== undefined) {
      locks[key] = value;
      present = true;
    }
  }
  return present ? locks : undefined;
};
var FOLIO_INSERTED_PICTURE_FRAME_LOCKS = {
  noChangeAspect: true
};
var serializeGraphicFrameLocks = (locks) => {
  if (!locks) {
    return "";
  }
  const attrs = GRAPHIC_FRAME_LOCK_KEYS.flatMap((key) => {
    const value = locks[key];
    return value === undefined ? [] : [`${GRAPHIC_FRAME_LOCK_ATTRIBUTES[key]}="${value ? "1" : "0"}"`];
  });
  const attrList = attrs.length > 0 ? ` ${attrs.join(" ")}` : "";
  return `<wp:cNvGraphicFramePr><a:graphicFrameLocks ${DRAWINGML_NAMESPACE}${attrList}/></wp:cNvGraphicFramePr>`;
};
export {
  FOLIO_INSERTED_PICTURE_FRAME_LOCKS,
  GRAPHIC_FRAME_LOCK_KEYS,
  parseGraphicFrameLocks,
  serializeGraphicFrameLocks
};
