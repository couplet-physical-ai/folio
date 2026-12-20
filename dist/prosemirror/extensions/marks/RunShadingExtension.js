// src/prosemirror/extensions/marks/RunShadingExtension.ts
import { ensureHexPrefix } from "../../../utils/colorResolver.js";
import { expectRunShadingMarkAttrs } from "../../attrs/index.js";
import { createMarkExtension } from "../create.js";
import {
  normalizeCssColorKey,
  parseDOMHighlightColor
} from "./HighlightExtension.js";
var RunShadingExtension = createMarkExtension({
  name: "runShading",
  schemaMarkName: "runShading",
  markSpec: {
    attrs: {
      rgb: { default: null },
      themeColor: { default: null },
      themeTint: { default: null },
      themeShade: { default: null },
      pattern: { default: null },
      patternColor: { default: null }
    },
    parseDOM: [
      {
        style: "background-color",
        getAttrs: (value) => {
          if (parseDOMHighlightColor(value)) {
            return false;
          }
          const hex = /^#(?<hex>[0-9a-fA-F]{6})$/u.exec(normalizeCssColorKey(value))?.groups?.["hex"];
          return hex ? { rgb: hex.toUpperCase() } : false;
        }
      }
    ],
    toDOM(mark) {
      const { rgb } = expectRunShadingMarkAttrs(mark);
      const background = rgb ? ensureHexPrefix(rgb) : "";
      return [
        "span",
        background ? { style: `background-color: ${background}` } : {},
        0
      ];
    }
  }
});
export {
  RunShadingExtension
};
