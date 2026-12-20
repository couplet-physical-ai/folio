// src/prosemirror/extensions/marks/AllCapsExtension.ts
import { createMarkExtension } from "../create.js";
var AllCapsExtension = createMarkExtension({
  name: "allCaps",
  schemaMarkName: "allCaps",
  markSpec: {
    parseDOM: [
      {
        style: "text-transform",
        getAttrs: (value) => value === "uppercase" ? {} : false
      }
    ],
    toDOM() {
      return ["span", { style: "text-transform: uppercase" }, 0];
    }
  }
});
export {
  AllCapsExtension
};
