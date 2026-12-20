// src/prosemirror/extensions/marks/CharacterStyleExtension.ts
import { expectCharacterStyleMarkAttrs } from "../../attrs/index.js";
import { createMarkExtension } from "../create.js";
var CharacterStyleExtension = createMarkExtension({
  name: "characterStyle",
  schemaMarkName: "characterStyle",
  markSpec: {
    attrs: {
      styleId: { default: "" }
    },
    parseDOM: [
      {
        tag: "span[data-character-style]",
        getAttrs: (dom) => {
          const styleId = dom.getAttribute("data-character-style");
          return styleId ? { styleId } : false;
        }
      }
    ],
    toDOM(mark) {
      const { styleId } = expectCharacterStyleMarkAttrs(mark);
      return ["span", { "data-character-style": styleId }, 0];
    }
  }
});
export {
  CharacterStyleExtension
};
