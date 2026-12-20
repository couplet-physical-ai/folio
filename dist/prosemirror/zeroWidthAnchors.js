// src/prosemirror/zeroWidthAnchors.ts
import {
  paragraphContentVerdict
} from "@stll/docx-core/ops";
import { expectCommentRangeBoundaryAttrs } from "./commentRangeBoundaryAttrs.js";
import { BOOKMARK_BOUNDARY_NODE_NAME } from "./extensions/nodes/BookmarkBoundaryExtension.js";
import { COMMENT_RANGE_BOUNDARY_NODE_NAME } from "./extensions/nodes/CommentRangeBoundaryExtension.js";
import { COMMENT_REFERENCE_NODE_NAME } from "./extensions/nodes/CommentReferenceExtension.js";
import { MOVE_RANGE_BOUNDARY_NODE_NAME } from "./extensions/nodes/MoveRangeBoundaryExtension.js";
import { RANGE_ANCHOR_NODE_NAME } from "./extensions/nodes/RangeAnchorExtension.js";
import { RENDERED_PAGE_BREAK_NODE_NAME } from "./extensions/nodes/RenderedPageBreakExtension.js";
import { TEXT_BOX_ANCHOR_NODE_NAME } from "./extensions/nodes/TextBoxAnchorExtension.js";
var ANCHOR_ITEMS = new Map([
  [BOOKMARK_BOUNDARY_NODE_NAME, "bookmarkStart"],
  [COMMENT_REFERENCE_NODE_NAME, "commentReference"],
  [COMMENT_RANGE_BOUNDARY_NODE_NAME, "commentRangeStart"],
  [MOVE_RANGE_BOUNDARY_NODE_NAME, "moveFromRangeStart"],
  [RANGE_ANCHOR_NODE_NAME, "commentRangeStart"],
  [RENDERED_PAGE_BREAK_NODE_NAME, "renderedPageBreak"],
  [TEXT_BOX_ANCHOR_NODE_NAME, "unit"]
]);
var isZeroWidthAnchor = (node) => ANCHOR_ITEMS.has(node.type.name);
var collectParagraphContent = (node, zeroWidthItems, view) => {
  if (node.type.name === COMMENT_RANGE_BOUNDARY_NODE_NAME) {
    zeroWidthItems.push(expectCommentRangeBoundaryAttrs(node).marker.type);
    return 0;
  }
  const item = ANCHOR_ITEMS.get(node.type.name);
  if (item !== undefined && item !== "unit") {
    zeroWidthItems.push(item);
    return 0;
  }
  if (view === "accepted" && node.marks.some(({ type }) => type.name === "deletion"))
    return 0;
  if (item === "unit" || node.isAtom || node.isLeaf) {
    return 1;
  }
  let width = 0;
  node.forEach((child) => {
    width += collectParagraphContent(child, zeroWidthItems, view);
  });
  return width;
};
var paragraphContentOf = (block, view = "current") => {
  let width = 0;
  const zeroWidthItems = [];
  block.forEach((child) => {
    width += collectParagraphContent(child, zeroWidthItems, view);
  });
  return paragraphContentVerdict({ width, zeroWidthItems });
};
export {
  isZeroWidthAnchor,
  paragraphContentOf
};
