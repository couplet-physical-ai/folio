// src/prosemirror/extensions/marks/HiddenTextExtension.ts
import { createMarkExtension } from "../create.js";
var HiddenTextExtension = createMarkExtension({
  name: "hidden",
  schemaMarkName: "hidden",
  markSpec: {
    parseDOM: [{ tag: "span.docx-hidden" }],
    toDOM() {
      return ["span", { class: "docx-hidden" }, 0];
    }
  }
});
export {
  HiddenTextExtension
};
