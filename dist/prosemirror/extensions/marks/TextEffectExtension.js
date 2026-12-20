// src/prosemirror/extensions/marks/TextEffectExtension.ts
import { TEXT_EFFECT_VALUES } from "../../../types/documentEnumValues.js";
import { expectTextEffectMarkAttrs } from "../../attrs/index.js";
import { createMarkExtension } from "../create.js";
var VARIANTS = TEXT_EFFECT_VALUES.filter((value) => value !== "none");
var isVariant = (value) => value !== null && VARIANTS.includes(value);
var TextEffectExtension = createMarkExtension({
  name: "textEffect",
  schemaMarkName: "textEffect",
  markSpec: {
    attrs: {
      effect: {}
    },
    parseDOM: [
      {
        tag: "span[data-effect]",
        getAttrs: (dom) => {
          if (typeof dom === "string") {
            return false;
          }
          const value = dom.getAttribute("data-effect");
          if (!isVariant(value)) {
            return false;
          }
          return { effect: value };
        }
      }
    ],
    toDOM(mark) {
      const { effect } = expectTextEffectMarkAttrs(mark);
      return [
        "span",
        {
          class: `docx-text-effect docx-text-effect-${effect}`,
          "data-effect": effect
        },
        0
      ];
    }
  }
});
export {
  TextEffectExtension
};
