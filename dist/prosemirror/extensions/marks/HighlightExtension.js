// src/prosemirror/extensions/marks/HighlightExtension.ts
import { panic } from "better-result";
import { HIGHLIGHT_COLOR_VALUES } from "../../../types/documentEnumValues.js";
import { resolveHighlightToCss } from "../../../utils/colorResolver.js";
import { expectHighlightMarkAttrs } from "../../attrs/index.js";
import { canonicalRunFormatting } from "../../canonicalCommands.js";
import { createMarkExtension } from "../create.js";
import { removeMark, setMark, withRunFormattingLock } from "./markUtils.js";
var CSS_HIGHLIGHT_TO_NAME = {
  "#000000": "black",
  "#00008b": "darkBlue",
  "#0000ff": "blue",
  "#006400": "darkGreen",
  "#008000": "darkGreen",
  "#008080": "darkCyan",
  "#008b8b": "darkCyan",
  "#00ff00": "green",
  "#00ffff": "cyan",
  "#800080": "darkMagenta",
  "#808000": "darkYellow",
  "#808080": "darkGray",
  "#8b0000": "darkRed",
  "#a9a9a9": "darkGray",
  "#c0c0c0": "lightGray",
  "#d3d3d3": "lightGray",
  "#ff0000": "red",
  "#ff00ff": "magenta",
  "#ffff00": "yellow",
  "#ffffff": "white",
  aqua: "cyan",
  black: "black",
  blue: "blue",
  cyan: "cyan",
  darkblue: "darkBlue",
  darkcyan: "darkCyan",
  darkgray: "darkGray",
  darkgreen: "darkGreen",
  darkgrey: "darkGray",
  darkmagenta: "darkMagenta",
  darkred: "darkRed",
  fuchsia: "magenta",
  gray: "darkGray",
  green: "green",
  grey: "darkGray",
  lightgray: "lightGray",
  lightgrey: "lightGray",
  lime: "green",
  magenta: "magenta",
  red: "red",
  white: "white",
  yellow: "yellow"
};
var readHighlightName = (value) => {
  for (const color of HIGHLIGHT_COLOR_VALUES) {
    if (color === value) {
      return color;
    }
  }
  return null;
};
var normalizeCssColorKey = (value) => {
  const compact = value.trim().toLowerCase().replace(/\s+/gu, "");
  const hexMatch = /^#(?<hex>[0-9a-f]{3}|[0-9a-f]{6})$/u.exec(compact);
  const hex = hexMatch?.groups?.["hex"];
  if (hex) {
    return hex.length === 3 ? `#${hex[0]}${hex[0]}${hex[1]}${hex[1]}${hex[2]}${hex[2]}` : `#${hex}`;
  }
  const rgbMatch = /^rgba?\((?<red>\d{1,3}),(?<green>\d{1,3}),(?<blue>\d{1,3})(?:,[^)]+)?\)$/u.exec(compact);
  if (!rgbMatch?.groups) {
    return compact;
  }
  const { red, green, blue } = rgbMatch.groups;
  return `#${cssColorComponentToHex(red)}${cssColorComponentToHex(green)}${cssColorComponentToHex(blue)}`;
};
var cssColorComponentToHex = (value) => {
  const component = Number(value);
  if (!Number.isFinite(component)) {
    return "00";
  }
  return Math.min(255, Math.max(0, component)).toString(16).padStart(2, "0");
};
var parseDOMHighlightColor = (value) => {
  const trimmed = value.trim();
  if (trimmed === "" || trimmed === "inherit" || trimmed === "initial" || trimmed === "none" || trimmed === "transparent" || trimmed === "unset") {
    return null;
  }
  const namedColor = readHighlightName(trimmed);
  if (namedColor && namedColor !== "none") {
    return namedColor;
  }
  return CSS_HIGHLIGHT_TO_NAME[normalizeCssColorKey(trimmed)] ?? null;
};
var HighlightExtension = createMarkExtension({
  name: "highlight",
  schemaMarkName: "highlight",
  markSpec: {
    attrs: {
      color: { default: "yellow" }
    },
    parseDOM: [
      {
        tag: "mark"
      },
      {
        style: "background-color",
        getAttrs: (value) => {
          const color = parseDOMHighlightColor(value);
          if (color) {
            return { color };
          }
          return false;
        }
      }
    ],
    toDOM(mark) {
      const { color } = expectHighlightMarkAttrs(mark);
      const cssColor = resolveHighlightToCss(color);
      return ["mark", { style: `background-color: ${cssColor}` }, 0];
    }
  },
  onSchemaReady(ctx) {
    const highlightType = ctx.schema.marks["highlight"];
    if (!highlightType) {
      panic("Missing mark type: highlight");
    }
    return {
      commands: {
        setHighlight: (color) => {
          if (!color || color === "none") {
            return withRunFormattingLock(removeMark(highlightType), (state) => canonicalRunFormatting(state, { highlight: null }));
          }
          const highlight = parseDOMHighlightColor(color) ?? "yellow";
          return withRunFormattingLock(setMark(highlightType, { color: highlight }), (state) => canonicalRunFormatting(state, { highlight }));
        },
        clearHighlight: () => withRunFormattingLock(removeMark(highlightType), (state) => canonicalRunFormatting(state, { highlight: null }))
      }
    };
  }
});
export {
  HighlightExtension,
  normalizeCssColorKey,
  parseDOMHighlightColor
};
