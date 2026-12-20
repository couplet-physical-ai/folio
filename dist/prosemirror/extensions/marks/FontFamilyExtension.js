// src/prosemirror/extensions/marks/FontFamilyExtension.ts
import { panic } from "better-result";
import { editingFontFamily } from "../../../layout-bridge/convert/editingFont.js";
import { canonicalRunFormatting } from "../../canonicalCommands.js";
import { createMarkExtension } from "../create.js";
import {
  canonicalSetMarkFormatting,
  removeMark,
  setMark,
  withRunFormattingLock
} from "./markUtils.js";
var FontFamilyExtension = createMarkExtension({
  name: "fontFamily",
  schemaMarkName: "fontFamily",
  markSpec: {
    attrs: {
      ascii: { default: null },
      hAnsi: { default: null },
      eastAsia: { default: null },
      cs: { default: null },
      hint: { default: null },
      asciiTheme: { default: null },
      hAnsiTheme: { default: null },
      eastAsiaTheme: { default: null },
      csTheme: { default: null }
    },
    parseDOM: [
      {
        style: "font-family",
        getAttrs: (value) => {
          const firstFont = (value.split(",")[0] ?? "").trim().replace(/['"]/gu, "");
          if (firstFont) {
            return { ascii: firstFont };
          }
          return false;
        }
      }
    ],
    toDOM(mark) {
      const fontFamily = editingFontFamily(mark, {});
      return fontFamily === null ? ["span", 0] : ["span", { style: `font-family: ${fontFamily}` }, 0];
    }
  },
  onSchemaReady(ctx) {
    const fontFamilyType = ctx.schema.marks["fontFamily"];
    if (!fontFamilyType) {
      panic("Missing mark type: fontFamily");
    }
    return {
      commands: {
        setFontFamily: (fontName) => withRunFormattingLock(setMark(fontFamilyType, {
          ascii: fontName,
          hAnsi: fontName
        }), (state) => canonicalSetMarkFormatting({
          state,
          type: fontFamilyType,
          attrs: { ascii: fontName, hAnsi: fontName }
        })),
        clearFontFamily: () => withRunFormattingLock(removeMark(fontFamilyType), (state) => canonicalRunFormatting(state, { fontFamily: null }))
      }
    };
  }
});
export {
  FontFamilyExtension
};
