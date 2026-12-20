// src/prosemirror/runContentProjection.ts
var RUN_CONTENT_PROJECTION = {
  text: ["text"],
  tab: ["tab"],
  break: ["hardBreak", "pageBreakRun"],
  symbol: ["symbol"],
  footnoteRef: ["text"],
  endnoteRef: ["text"],
  noteMarker: ["noteMarker"],
  fieldChar: [],
  instrText: [],
  softHyphen: ["text"],
  noBreakHyphen: ["text"],
  renderedPageBreak: ["renderedPageBreak"],
  preservedXml: ["preservedXml"],
  drawing: ["image"],
  shape: ["shape", "textBoxAnchor"]
};
var RUN_CONTENT_INLINE_NODE_NAMES = [
  ...new Set(Object.values(RUN_CONTENT_PROJECTION).flat())
];
var isRunContentInlineNodeName = (name) => RUN_CONTENT_INLINE_NODE_NAMES.some((candidate) => candidate === name);
var isRunContentProjectionNode = (sourceType, nodeName) => RUN_CONTENT_PROJECTION[sourceType].some((name) => name === nodeName);
export {
  RUN_CONTENT_INLINE_NODE_NAMES,
  isRunContentInlineNodeName,
  isRunContentProjectionNode
};
