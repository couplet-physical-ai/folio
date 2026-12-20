// src/prosemirror/extensions/nodes/inlineAnchorDom.ts
var INLINE_ANCHOR_DOM_STYLE = "display: inline-block; width: 0; height: 0; overflow: hidden;";
var INLINE_ANCHOR_NODE_NAMES = new Set([
  "bookmarkBoundary",
  "commentRangeBoundary",
  "commentReference",
  "moveRangeBoundary",
  "noteMarker",
  "rangeAnchor",
  "renderedPageBreak"
]);
var isInlineAnchor = (node) => INLINE_ANCHOR_NODE_NAMES.has(node.type.name);
export {
  INLINE_ANCHOR_DOM_STYLE,
  isInlineAnchor
};
