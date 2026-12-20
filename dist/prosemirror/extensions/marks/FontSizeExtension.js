// src/prosemirror/extensions/marks/FontSizeExtension.ts
import { panic } from "better-result";
import { expectFontSizeMarkAttrs } from "../../attrs/index.js";
import { createMarkExtension } from "../create.js";
import {
  clearFontSizeForAllScripts,
  setFontSizeForAllScripts
} from "./markUtils.js";
var FontSizeExtension = createMarkExtension({
  name: "fontSize",
  schemaMarkName: "fontSize",
  markSpec: {
    attrs: {
      size: { default: 24 }
    },
    parseDOM: [
      {
        style: "font-size",
        getAttrs: (value) => {
          const pxMatch = /^(?<value>[\d.]+)px$/u.exec(value);
          if (pxMatch) {
            const px = Number.parseFloat(pxMatch.groups?.["value"] ?? "0");
            const pt = px * 0.75;
            return { size: Math.round(pt * 2) };
          }
          const ptMatch = /^(?<value>[\d.]+)pt$/u.exec(value);
          if (ptMatch) {
            return {
              size: Math.round(Number.parseFloat(ptMatch.groups?.["value"] ?? "0") * 2)
            };
          }
          return false;
        }
      }
    ],
    toDOM(mark) {
      const { size } = expectFontSizeMarkAttrs(mark);
      const pt = size / 2;
      const lineHeight = (pt * 1.15).toFixed(2);
      return [
        "span",
        { style: `font-size: ${pt}pt; line-height: ${lineHeight}pt` },
        0
      ];
    }
  },
  onSchemaReady(ctx) {
    const fontSizeType = ctx.schema.marks["fontSize"];
    if (!fontSizeType) {
      panic("Missing mark type: fontSize");
    }
    return {
      commands: {
        setFontSize: (size) => setFontSizeForAllScripts(fontSizeType, size),
        clearFontSize: () => clearFontSizeForAllScripts(fontSizeType)
      }
    };
  }
});
export {
  FontSizeExtension
};
