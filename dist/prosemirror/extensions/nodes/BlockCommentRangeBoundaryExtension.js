// src/prosemirror/extensions/nodes/BlockCommentRangeBoundaryExtension.ts
import {
  expectCommentRangeBoundaryAttrs,
  readCommentRangeBoundaryMarker
} from "../../commentRangeBoundaryAttrs.js";
import { createNodeExtension } from "../create.js";
var BLOCK_COMMENT_RANGE_BOUNDARY_NODE_NAME = "blockCommentRangeBoundary";
var BLOCK_COMMENT_RANGE_BOUNDARY_DOM_ATTRIBUTE = "data-docx-block-comment-range-boundary";
var BlockCommentRangeBoundaryExtension = createNodeExtension({
  name: BLOCK_COMMENT_RANGE_BOUNDARY_NODE_NAME,
  schemaNodeName: BLOCK_COMMENT_RANGE_BOUNDARY_NODE_NAME,
  nodeSpec: {
    group: "block",
    atom: true,
    selectable: false,
    attrs: { marker: {} },
    parseDOM: [
      {
        tag: `div[${BLOCK_COMMENT_RANGE_BOUNDARY_DOM_ATTRIBUTE}]`,
        getAttrs(dom) {
          const raw = dom.getAttribute(BLOCK_COMMENT_RANGE_BOUNDARY_DOM_ATTRIBUTE);
          if (raw === null)
            return false;
          try {
            const marker = readCommentRangeBoundaryMarker(JSON.parse(raw));
            return marker ? { marker } : false;
          } catch {
            return false;
          }
        }
      }
    ],
    toDOM(node) {
      return [
        "div",
        {
          [BLOCK_COMMENT_RANGE_BOUNDARY_DOM_ATTRIBUTE]: JSON.stringify(expectCommentRangeBoundaryAttrs(node).marker),
          "aria-hidden": "true",
          contenteditable: "false",
          style: "display: none;"
        }
      ];
    }
  }
});
export {
  BLOCK_COMMENT_RANGE_BOUNDARY_NODE_NAME,
  BlockCommentRangeBoundaryExtension
};
