// src/prosemirror/extensions/marks/UnderlineExtension.ts
import { panic } from "better-result";
import {
  PLAIN_UNDERLINE,
  underlineDecorationCss,
  underlineStyleFromCssDecoration
} from "../../../utils/formatToStyle.js";
import { expectUnderlineMarkAttrs } from "../../attrs/index.js";
import { createMarkExtension } from "../create.js";
import {
  canonicalSetMarkFormatting,
  setMark,
  toggleUnderlineMark,
  withRunFormattingLock
} from "./markUtils.js";
var NO_UNDERLINE = "none";
var UnderlineExtension = createMarkExtension({
  name: "underline",
  schemaMarkName: "underline",
  markSpec: {
    attrs: {
      style: { default: PLAIN_UNDERLINE },
      color: { default: null }
    },
    parseDOM: [
      { tag: "u" },
      {
        style: "text-decoration",
        getAttrs: (value) => {
          if (value.includes("underline")) {
            return { style: underlineStyleFromCssDecoration(value) };
          }
          return value.includes(NO_UNDERLINE) ? { style: NO_UNDERLINE } : false;
        }
      }
    ],
    toDOM(mark) {
      const { style = PLAIN_UNDERLINE, color } = expectUnderlineMarkAttrs(mark);
      const { decorationStyle, decorationThickness } = underlineDecorationCss(style);
      const line = decorationStyle === undefined ? NO_UNDERLINE : `underline ${decorationStyle}`;
      const declarations = [`text-decoration: ${line}`];
      if (decorationThickness !== undefined) {
        declarations.push(`text-decoration-thickness: ${decorationThickness}`);
      }
      if (color?.rgb) {
        declarations.push(`text-decoration-color: #${color.rgb}`);
      }
      return ["span", { style: declarations.join("; ") }, 0];
    }
  },
  onSchemaReady(ctx) {
    const underlineType = ctx.schema.marks["underline"];
    if (!underlineType) {
      panic("Missing mark type: underline");
    }
    return {
      commands: {
        toggleUnderline: () => toggleUnderlineMark(underlineType),
        setUnderlineStyle: (style, color) => withRunFormattingLock(setMark(underlineType, { style, color }), (state) => canonicalSetMarkFormatting({
          state,
          type: underlineType,
          attrs: { style, color }
        }))
      },
      keyboardShortcuts: {
        "Mod-u": toggleUnderlineMark(underlineType)
      }
    };
  }
});
export {
  UnderlineExtension
};
