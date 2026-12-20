// src/docx/markupRangeMarker.ts
import {
  parseCopyOriginAncestors,
  parseKeptCut
} from "./reviewResolutionProvenance.js";
import {
  getAttribute,
  parseNumericAttribute
} from "./xmlParser.js";
var DISPLACED_BY_CUSTOM_XML = new Set(["next", "prev"]);
var parseDisplacedByCustomXml = (node) => {
  const value = getAttribute(node, "w", "displacedByCustomXml") ?? "";
  return DISPLACED_BY_CUSTOM_XML.has(value) ? value : undefined;
};
var parseMarkupRangeMarker = (node) => {
  const marker = {
    id: parseNumericAttribute(node, "w", "id") ?? 0
  };
  const displacedByCustomXml = parseDisplacedByCustomXml(node);
  if (displacedByCustomXml !== undefined) {
    marker.displacedByCustomXml = displacedByCustomXml;
  }
  return marker;
};
var parseCopyOriginMarker = (node) => {
  const copyOriginAncestors = parseCopyOriginAncestors(node);
  return copyOriginAncestors === undefined ? {} : { copyOriginAncestors };
};
var parseKeptCutMarker = (node) => {
  const keptCut = parseKeptCut(node);
  return keptCut === undefined ? {} : { keptCut };
};
var parseBookmarkRangeMarker = (node) => {
  const marker = {
    ...parseMarkupRangeMarker(node),
    ...parseCopyOriginMarker(node),
    name: getAttribute(node, "w", "name") ?? ""
  };
  const colFirst = parseNumericAttribute(node, "w", "colFirst");
  if (colFirst !== undefined) {
    marker.colFirst = colFirst;
  }
  const colLast = parseNumericAttribute(node, "w", "colLast");
  if (colLast !== undefined) {
    marker.colLast = colLast;
  }
  return marker;
};
var parseMoveBookmarkMarker = (node) => {
  const author = (getAttribute(node, "w", "author") ?? "").trim();
  const marker = {
    ...parseBookmarkRangeMarker(node),
    author: author.length > 0 ? author : "Unknown"
  };
  const date = (getAttribute(node, "w", "date") ?? "").trim();
  if (date.length > 0) {
    marker.date = date;
  }
  return marker;
};
var parseNativeMoveRange = (node, type) => type === "moveFromRangeStart" || type === "moveToRangeStart" ? { type, ...parseMoveBookmarkMarker(node) } : { type, ...parseMarkupRangeMarker(node), ...parseCopyOriginMarker(node) };
var BLOCK_MOVE_RANGE_MARKER_HANDLERS = {
  moveFromRangeStart: (child, { modelled }) => {
    modelled.push(parseNativeMoveRange(child, "moveFromRangeStart"));
  },
  moveFromRangeEnd: (child, { modelled }) => {
    modelled.push(parseNativeMoveRange(child, "moveFromRangeEnd"));
  },
  moveToRangeStart: (child, { modelled }) => {
    modelled.push(parseNativeMoveRange(child, "moveToRangeStart"));
  },
  moveToRangeEnd: (child, { modelled }) => {
    modelled.push(parseNativeMoveRange(child, "moveToRangeEnd"));
  }
};
var BLOCK_COMMENT_RANGE_MARKER_HANDLERS = {
  commentRangeStart: (child, { modelled }) => {
    modelled.push({
      type: "commentRangeStart",
      ...parseMarkupRangeMarker(child)
    });
  },
  commentRangeEnd: (child, { modelled }) => {
    modelled.push({
      type: "commentRangeEnd",
      ...parseMarkupRangeMarker(child)
    });
  }
};
export {
  BLOCK_COMMENT_RANGE_MARKER_HANDLERS,
  BLOCK_MOVE_RANGE_MARKER_HANDLERS,
  parseBookmarkRangeMarker,
  parseCopyOriginMarker,
  parseKeptCutMarker,
  parseMarkupRangeMarker,
  parseMoveBookmarkMarker,
  parseNativeMoveRange
};
