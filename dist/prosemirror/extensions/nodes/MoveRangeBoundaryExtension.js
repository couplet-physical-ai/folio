// src/prosemirror/extensions/nodes/MoveRangeBoundaryExtension.ts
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
import { INLINE_ANCHOR_DOM_STYLE } from "./inlineAnchorDom.js";
var MOVE_RANGE_BOUNDARY_NODE_NAME = "moveRangeBoundary";
var MOVE_RANGE_BOUNDARY_DOM_ATTRIBUTE = "data-docx-move-range-boundary";
var MoveRangeBoundaryExtension = createNodeExtension({
  name: MOVE_RANGE_BOUNDARY_NODE_NAME,
  schemaNodeName: MOVE_RANGE_BOUNDARY_NODE_NAME,
  nodeSpec: (options) => ({
    inline: true,
    group: "inline",
    marks: "_",
    atom: true,
    selectable: false,
    attrs: { marker: {} },
    parseDOM: [
      {
        tag: `span[${MOVE_RANGE_BOUNDARY_DOM_ATTRIBUTE}]`,
        getAttrs(dom) {
          const raw = dom.getAttribute(MOVE_RANGE_BOUNDARY_DOM_ATTRIBUTE);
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
        "span",
        {
          [MOVE_RANGE_BOUNDARY_DOM_ATTRIBUTE]: JSON.stringify(marker),
          "aria-hidden": "true",
          contenteditable: "false",
          style: INLINE_ANCHOR_DOM_STYLE,
          ...internalClipboardToken ? {
            [INTERNAL_CLIPBOARD_TOKEN_ATTRIBUTE]: internalClipboardToken
          } : {}
        }
      ];
    }
  })
});
export {
  MOVE_RANGE_BOUNDARY_DOM_ATTRIBUTE,
  MOVE_RANGE_BOUNDARY_NODE_NAME,
  MoveRangeBoundaryExtension
};
