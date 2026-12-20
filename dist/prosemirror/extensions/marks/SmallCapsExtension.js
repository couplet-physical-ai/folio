// src/prosemirror/extensions/marks/SmallCapsExtension.ts
import { createMarkExtension } from "../create.js";
var SmallCapsExtension = createMarkExtension({
  name: "smallCaps",
  schemaMarkName: "smallCaps",
  markSpec: {
    parseDOM: [
      {
        style: "font-variant",
        getAttrs: (value) => value === "small-caps" ? {} : false
      }
    ],
    toDOM() {
      return ["span", { style: "font-variant: small-caps" }, 0];
    }
  }
});
export {
  SmallCapsExtension
};
