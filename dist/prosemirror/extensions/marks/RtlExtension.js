// src/prosemirror/extensions/marks/RtlExtension.ts
import { createMarkExtension } from "../create.js";
var RtlExtension = createMarkExtension({
  name: "rtl",
  schemaMarkName: "rtl",
  markSpec: {
    parseDOM: [
      {
        tag: "span[dir=rtl]",
        getAttrs: (dom) => typeof dom !== "string" && dom.getAttribute("dir")?.toLowerCase() === "rtl" ? {} : false
      }
    ],
    toDOM() {
      return ["span", { dir: "rtl" }, 0];
    }
  }
});
export {
  RtlExtension
};
