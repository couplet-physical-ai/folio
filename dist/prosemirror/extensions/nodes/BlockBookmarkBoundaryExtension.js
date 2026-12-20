// src/prosemirror/extensions/nodes/BlockBookmarkBoundaryExtension.ts
import { createNodeExtension } from "../create.js";
import {
  bookmarkBoundaryAttrSpec,
  bookmarkBoundaryDomAttributes,
  parseBookmarkBoundaryDom
} from "./bookmarkBoundaryDom.js";
var BLOCK_BOOKMARK_BOUNDARY_NODE_NAME = "blockBookmarkBoundary";
var BlockBookmarkBoundaryExtension = createNodeExtension({
  name: BLOCK_BOOKMARK_BOUNDARY_NODE_NAME,
  schemaNodeName: BLOCK_BOOKMARK_BOUNDARY_NODE_NAME,
  nodeSpec: (options) => ({
    group: "block",
    atom: true,
    selectable: false,
    attrs: bookmarkBoundaryAttrSpec,
    parseDOM: [
      {
        tag: "div[data-docx-bookmark-boundary]",
        getAttrs: (dom) => parseBookmarkBoundaryDom(dom, options.getInternalClipboardToken?.())
      }
    ],
    toDOM(node) {
      return [
        "div",
        bookmarkBoundaryDomAttributes(node, options.getInternalClipboardToken?.())
      ];
    }
  })
});
export {
  BLOCK_BOOKMARK_BOUNDARY_NODE_NAME,
  BlockBookmarkBoundaryExtension
};
