// src/prosemirror/extensions/marks/TextColorExtension.ts
import { panic } from "better-result";
import { textToStyle } from "../../../utils/formatToStyle.js";
import { expectTextColorMarkAttrs } from "../../attrs/index.js";
import { canonicalRunFormatting } from "../../canonicalCommands.js";
import { clearRunColor } from "../../clearRunColor.js";
import { createMarkExtension } from "../create.js";
import { setMark, withRunFormattingLock } from "./markUtils.js";
var TextColorExtension = createMarkExtension({
  name: "textColor",
  schemaMarkName: "textColor",
  markSpec: {
    attrs: {
      rgb: { default: null },
      themeColor: { default: null },
      themeTint: { default: null },
      themeShade: { default: null }
    },
    parseDOM: [
      {
        style: "color",
        getAttrs: (value) => {
          const hexMatch = /^#(?<hex>[0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/u.exec(value);
          if (hexMatch) {
            return { rgb: (hexMatch.groups?.["hex"] ?? "").toUpperCase() };
          }
          return false;
        }
      }
    ],
    toDOM(mark) {
      const colorAttrs = expectTextColorMarkAttrs(mark);
      const style = textToStyle({ color: colorAttrs });
      const cssColor = style.color;
      const cssString = typeof cssColor === "string" && cssColor ? `color: ${cssColor}` : "";
      return ["span", { style: cssString }, 0];
    }
  },
  onSchemaReady(ctx) {
    const textColorType = ctx.schema.marks["textColor"];
    if (!textColorType) {
      panic("Missing mark type: textColor");
    }
    return {
      commands: {
        setTextColor: (attrs) => {
          if (!attrs.rgb && !attrs.themeColor) {
            return withRunFormattingLock(clearRunColor(), (state) => canonicalRunFormatting(state, { color: null }));
          }
          return withRunFormattingLock(setMark(textColorType, attrs), (state) => canonicalRunFormatting(state, { color: attrs }));
        },
        clearTextColor: () => withRunFormattingLock(clearRunColor(), (state) => canonicalRunFormatting(state, { color: null }))
      }
    };
  }
});
export {
  TextColorExtension
};
