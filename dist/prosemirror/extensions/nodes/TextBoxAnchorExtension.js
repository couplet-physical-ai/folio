// src/prosemirror/extensions/nodes/TextBoxAnchorExtension.ts
import { expectTextBoxAnchorAttrs } from "../../textBoxAnchorAttrs.js";
import { createNodeExtension } from "../create.js";
var TEXT_BOX_ANCHOR_NODE_NAME = "textBoxAnchor";
var TextBoxAnchorExtension = createNodeExtension({
  name: TEXT_BOX_ANCHOR_NODE_NAME,
  schemaNodeName: TEXT_BOX_ANCHOR_NODE_NAME,
  nodeSpec: (options) => ({
    inline: true,
    group: "inline",
    marks: "_",
    atom: true,
    selectable: false,
    attrs: {
      anchorId: {},
      _docxRunFormatting: { default: null }
    },
    parseDOM: [
      {
        tag: "span[data-docx-textbox-anchor]",
        getAttrs(dom) {
          if (!(dom instanceof HTMLElement)) {
            return false;
          }
          const anchorId = dom.dataset["docxTextboxAnchor"];
          return anchorId ? { anchorId } : false;
        }
      }
    ],
    toDOM(node) {
      const { anchorId } = expectTextBoxAnchorAttrs(node);
      return [
        "span",
        {
          "data-docx-textbox-anchor": anchorId,
          "aria-hidden": "true",
          contenteditable: "false",
          style: "display: inline-block; width: 0; height: 0; overflow: hidden; pointer-events: none;",
          ...options.getInternalClipboardToken ? {
            "data-docx-internal-clipboard": options.getInternalClipboardToken()
          } : {}
        }
      ];
    }
  })
});
export {
  TEXT_BOX_ANCHOR_NODE_NAME,
  TextBoxAnchorExtension
};
