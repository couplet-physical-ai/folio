// src/prosemirror/extensions/nodes/PageBreakExtension.ts
import { createNodeExtension } from "../create.js";
var PageBreakExtension = createNodeExtension({
  name: "pageBreak",
  schemaNodeName: "pageBreak",
  nodeSpec: {
    group: "block",
    atom: true,
    selectable: true,
    parseDOM: [{ tag: "div.docx-page-break" }],
    toDOM() {
      return ["div", { class: "docx-page-break" }];
    }
  }
});
export {
  PageBreakExtension
};
