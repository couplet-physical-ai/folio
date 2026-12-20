// src/prosemirror/extensions/marks/LanguageExtension.ts
import { expectLanguageMarkAttrs } from "../../attrs/index.js";
import { createMarkExtension } from "../create.js";
var LanguageExtension = createMarkExtension({
  name: "language",
  schemaMarkName: "language",
  markSpec: {
    attrs: {
      val: { default: null },
      eastAsia: { default: null },
      bidi: { default: null }
    },
    parseDOM: [
      {
        tag: "span[lang]",
        getAttrs: (dom) => typeof dom === "string" ? false : { val: dom.getAttribute("lang") ?? undefined }
      }
    ],
    toDOM(mark) {
      const { val, eastAsia, bidi } = expectLanguageMarkAttrs(mark);
      const language = val ?? eastAsia ?? bidi;
      return language ? ["span", { lang: language }, 0] : ["span", 0];
    }
  }
});
export {
  LanguageExtension
};
