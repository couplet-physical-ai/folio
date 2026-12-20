// src/prosemirror/extensions/nodes/BlockMoveRangeBoundaryExtension.ts
import {
  INTERNAL_CLIPBOARD_TOKEN_ATTRIBUTE,
  isInternalClipboardDom
} from "../../copyOriginDom.js";
import {
  expectMoveRangeBoundaryAttrs,
  moveRangeMarkerForDom,
  readMoveRangeMarker,
  withoutUntrustedCopyOrigin
} from "../../moveRangeBoundaryAttrs.js";
import { createNodeExtension } from "../create.js";
var BLOCK_MOVE_RANGE_BOUNDARY_NODE_NAME = "blockMoveRangeBoundary";
var BLOCK_MOVE_RANGE_BOUNDARY_DOM_ATTRIBUTE = "data-docx-block-move-range-boundary";
var BlockMoveRangeBoundaryExtension = createNodeExtension({
  name: BLOCK_MOVE_RANGE_BOUNDARY_NODE_NAME,
  schemaNodeName: BLOCK_MOVE_RANGE_BOUNDARY_NODE_NAME,
  nodeSpec: (options) => ({
    group: "block",
    atom: true,
    selectable: false,
    attrs: { marker: {} },
    parseDOM: [
      {
        tag: `div[${BLOCK_MOVE_RANGE_BOUNDARY_DOM_ATTRIBUTE}]`,
        getAttrs(dom) {
          const raw = dom.getAttribute(BLOCK_MOVE_RANGE_BOUNDARY_DOM_ATTRIBUTE);
          if (raw === null) {
            return false;
          }
          try {
            const marker = JSON.parse(raw);
            const markerForRead = isInternalClipboardDom(dom, options.getInternalClipboardToken?.()) ? marker : withoutUntrustedCopyOrigin(marker);
            const result = readMoveRangeMarker(markerForRead);
            return result.ok ? { marker: result.value } : false;
          } catch {
            return false;
          }
        }
      }
    ],
    toDOM(node) {
      const internalClipboardToken = options.getInternalClipboardToken?.();
      const marker = moveRangeMarkerForDom(expectMoveRangeBoundaryAttrs(node), internalClipboardToken);
      return [
        "div",
        {
          [BLOCK_MOVE_RANGE_BOUNDARY_DOM_ATTRIBUTE]: JSON.stringify(marker),
          "aria-hidden": "true",
          contenteditable: "false",
          style: "display: none;",
          ...internalClipboardToken ? {
            [INTERNAL_CLIPBOARD_TOKEN_ATTRIBUTE]: internalClipboardToken
          } : {}
        }
      ];
    }
  })
});
export {
  BLOCK_MOVE_RANGE_BOUNDARY_NODE_NAME,
  BlockMoveRangeBoundaryExtension
};
