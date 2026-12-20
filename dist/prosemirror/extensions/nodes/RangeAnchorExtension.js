// src/prosemirror/extensions/nodes/RangeAnchorExtension.ts
import { MAX_REVIEW_HISTORY_ATTRIBUTE_LENGTH } from "../../../reviewHistoryLimits.js";
import {
  INTERNAL_CLIPBOARD_TOKEN_ATTRIBUTE,
  isInternalClipboardDom
} from "../../copyOriginDom.js";
import { withoutUntrustedCopyOrigin } from "../../moveRangeBoundaryAttrs.js";
import {
  readRangeAnchorAttrs,
  readRangeAnchorValues
} from "../../rangeAnchorAttrs.js";
import { createNodeExtension } from "../create.js";
import { INLINE_ANCHOR_DOM_STYLE } from "./inlineAnchorDom.js";
var RANGE_ANCHOR_NODE_NAME = "rangeAnchor";
var RANGE_ANCHOR_DOM_ATTRIBUTE = "data-docx-range-anchor";
var RangeAnchorExtension = createNodeExtension({
  name: RANGE_ANCHOR_NODE_NAME,
  schemaNodeName: RANGE_ANCHOR_NODE_NAME,
  nodeSpec: (options) => ({
    inline: true,
    group: "inline",
    marks: "_",
    atom: true,
    selectable: false,
    attrs: {
      markers: {}
    },
    parseDOM: [
      {
        tag: `span[${RANGE_ANCHOR_DOM_ATTRIBUTE}]`,
        getAttrs(dom) {
          const raw = dom.getAttribute(RANGE_ANCHOR_DOM_ATTRIBUTE);
          if (raw === null || raw.length > MAX_REVIEW_HISTORY_ATTRIBUTE_LENGTH) {
            return false;
          }
          const parsed = parseMarkers(raw);
          if (parsed === null) {
            return false;
          }
          const markers = isInternalClipboardDom(dom, options.getInternalClipboardToken?.()) ? parsed : { markers: parsed.markers.map(withoutUntrustedCopyOrigin) };
          const result = readRangeAnchorValues(markers.markers);
          return result.ok ? result.value : false;
        }
      }
    ],
    toDOM(node) {
      const attrs = readRangeAnchorAttrs(node);
      const internalClipboardToken = options.getInternalClipboardToken?.();
      let serializedMarkers = "";
      if (attrs.ok) {
        const markers = internalClipboardToken === undefined ? { markers: attrs.value.markers.map(withoutUntrustedCopyOrigin) } : attrs.value;
        serializedMarkers = JSON.stringify(markers);
      }
      return [
        "span",
        {
          [RANGE_ANCHOR_DOM_ATTRIBUTE]: serializedMarkers,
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
var parseMarkers = (raw) => {
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || !("markers" in parsed))
      return null;
    const result = readRangeAnchorValues(parsed.markers);
    return result.ok ? result.value : null;
  } catch {
    return null;
  }
};
export {
  RANGE_ANCHOR_DOM_ATTRIBUTE,
  RANGE_ANCHOR_NODE_NAME,
  RangeAnchorExtension
};
