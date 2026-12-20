// src/prosemirror/extensions/nodes/RenderedPageBreakExtension.ts
import { createNodeExtension } from "../create.js";
import { INLINE_ANCHOR_DOM_STYLE } from "./inlineAnchorDom.js";
var RENDERED_PAGE_BREAK_NODE_NAME = "renderedPageBreak";
var RenderedPageBreakExtension = createNodeExtension({
  name: RENDERED_PAGE_BREAK_NODE_NAME,
  schemaNodeName: RENDERED_PAGE_BREAK_NODE_NAME,
  nodeSpec: {
    inline: true,
    group: "inline",
    atom: true,
    selectable: false,
    parseDOM: [{ tag: "span[data-docx-rendered-page-break]" }],
    toDOM() {
      return [
        "span",
        {
          "data-docx-rendered-page-break": "true",
          style: INLINE_ANCHOR_DOM_STYLE
        }
      ];
    }
  }
});
export {
  RENDERED_PAGE_BREAK_NODE_NAME,
  RenderedPageBreakExtension
};
