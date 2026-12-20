// src/layout-bridge/convert/runFormattingMerge.ts
import { expectCharacterStyleMarkAttrs } from "../../prosemirror/attrs/index.js";
import {
  resolveEffectiveRunStyleFormatting
} from "../../prosemirror/runStyleFormatting.js";
import { STYLE_TOGGLE_KEYS } from "../../utils/textFormattingMerge.js";
var DEFAULT_BLACK_TEXT_COLOR_VALUES = new Set(["000000", "000"]);
function normalizeResolvedTextColor(color) {
  return color.trim().toLowerCase().replace(/^#/u, "");
}
function isDefaultBlackResolvedTextColor(color) {
  return DEFAULT_BLACK_TEXT_COLOR_VALUES.has(normalizeResolvedTextColor(color));
}
function areResolvedTextColorsEqual(left, right) {
  return normalizeResolvedTextColor(left) === normalizeResolvedTextColor(right);
}
function markDefaultBlackTextColorSource(formatting, paraDefaults) {
  if (formatting.textColorSource === "direct" || formatting.color === undefined || paraDefaults.color === undefined || !isDefaultBlackResolvedTextColor(formatting.color) || !areResolvedTextColorsEqual(formatting.color, paraDefaults.color)) {
    return formatting;
  }
  return {
    ...formatting,
    textColorSource: "paragraphDefault"
  };
}
function mergeRunFormatting(paraDefaults, formatting) {
  if (formatting.isDeletion && formatting.usesHistoricalFormatting) {
    return formatting;
  }
  const merged = {
    ...paraDefaults,
    ...markDefaultBlackTextColorSource(formatting, paraDefaults)
  };
  if (formatting.fontFamily !== undefined && formatting.alternateFontFamily === undefined) {
    delete merged.alternateFontFamily;
  }
  if (formatting.eastAsiaFontFamily !== undefined && formatting.eastAsiaAlternateFontFamily === undefined) {
    delete merged.eastAsiaAlternateFontFamily;
  }
  if (formatting.hAnsiFontFamily !== undefined && formatting.hAnsiAlternateFontFamily === undefined) {
    delete merged.hAnsiAlternateFontFamily;
  }
  if (formatting.complexScriptFontFamily !== undefined && formatting.complexScriptAlternateFontFamily === undefined) {
    delete merged.complexScriptAlternateFontFamily;
  }
  if (merged.letterSpacing === 0) {
    delete merged.letterSpacing;
  }
  if (formatting.horizontalScale === 100 && paraDefaults.horizontalScale === undefined) {
    delete merged.horizontalScale;
  }
  return merged;
}
var CHARACTER_STYLE_TOGGLE_LAYOUT_PROPERTIES = {
  allCaps: "allCaps",
  bold: "bold",
  boldCs: "complexScriptBold",
  emboss: "emboss",
  hidden: "hidden",
  imprint: "imprint",
  italic: "italic",
  italicCs: "complexScriptItalic",
  outline: "textOutline",
  shadow: "textShadow",
  smallCaps: "smallCaps",
  strike: "strike"
};
function applyCharacterStyleToggleFormatting({
  formatting,
  marks,
  paragraphFormatting,
  styleResolver
}) {
  const characterStyleMark = marks.find((mark) => mark.type.name === "characterStyle");
  const styleRPr = characterStyleMark ? styleResolver.getRunStyleOwnProperties(expectCharacterStyleMarkAttrs(characterStyleMark).styleId) : styleResolver.getDefaultCharacterStyle()?.rPr;
  if (!styleRPr) {
    return;
  }
  const effectiveStyleFormatting = resolveEffectiveRunStyleFormatting({
    marks,
    paragraphFormatting,
    styleResolver
  });
  for (const property of STYLE_TOGGLE_KEYS) {
    if (styleRPr[property] === undefined) {
      continue;
    }
    const layoutProperty = CHARACTER_STYLE_TOGGLE_LAYOUT_PROPERTIES[property];
    if (formatting[layoutProperty] === undefined) {
      Reflect.set(formatting, layoutProperty, effectiveStyleFormatting?.[property] ?? false);
    }
  }
}
var suppressInheritedRunFormatting = (formatting, property) => {
  Reflect.set(formatting, property, undefined);
};
var RUN_FORMATTING_OVERRIDE_HANDLERS = {
  _authoredOff() {},
  _authoredOn() {},
  _authoredValues() {},
  allCaps(formatting, value) {
    if (typeof value === "boolean") {
      formatting.allCaps = value;
    }
  },
  bold(formatting, value) {
    if (typeof value === "boolean") {
      formatting.bold = value;
    }
  },
  boldCs(formatting, value) {
    if (typeof value === "boolean") {
      formatting.complexScriptBold = value;
    }
  },
  color(formatting, value) {
    if (value === "auto") {
      suppressInheritedRunFormatting(formatting, "color");
      suppressInheritedRunFormatting(formatting, "textColorSource");
    }
  },
  complexScriptPropertyAbsences() {},
  cs(formatting, value) {
    if (typeof value === "boolean") {
      formatting.forceComplexScript = value;
    }
  },
  directFontProperties() {},
  doubleStrike(formatting, value) {
    if (value === false && formatting.strike === undefined) {
      formatting.strike = false;
    }
  },
  effect(formatting, value) {
    if (value === "none") {
      suppressInheritedRunFormatting(formatting, "textEffect");
    }
  },
  emboss(formatting, value) {
    if (typeof value === "boolean") {
      formatting.emboss = value;
    }
  },
  emphasisMark(formatting, value) {
    if (value === "none") {
      suppressInheritedRunFormatting(formatting, "emphasisMark");
    }
  },
  fontSizeCs(formatting, value) {
    if (typeof value === "number") {
      formatting.complexScriptFontSize = value / 2;
    }
  },
  noProof() {},
  hidden(formatting, value) {
    if (typeof value === "boolean") {
      formatting.hidden = value;
    }
  },
  highlight(formatting, value) {
    if (value === "none") {
      suppressInheritedRunFormatting(formatting, "highlight");
    }
  },
  imprint(formatting, value) {
    if (typeof value === "boolean") {
      formatting.imprint = value;
    }
  },
  italic(formatting, value) {
    if (typeof value === "boolean") {
      formatting.italic = value;
    }
  },
  italicCs(formatting, value) {
    if (typeof value === "boolean") {
      formatting.complexScriptItalic = value;
    }
  },
  kerning(formatting, value) {
    if (value === 0) {
      formatting.kerningMinPt = 0;
    }
  },
  outline(formatting, value) {
    if (typeof value === "boolean") {
      formatting.textOutline = value;
    }
  },
  position(formatting, value) {
    if (value === 0) {
      formatting.positionPx = 0;
    }
  },
  rtl(formatting, value) {
    if (value === false) {
      formatting.rtl = false;
    }
  },
  scale(formatting, value) {
    if (value === 100) {
      formatting.horizontalScale = 100;
    }
  },
  shading(formatting, value) {
    if (typeof value === "object" && value !== null && Reflect.get(value, "pattern") === "nil") {
      suppressInheritedRunFormatting(formatting, "shading");
    }
  },
  shadow(formatting, value) {
    if (typeof value === "boolean") {
      formatting.textShadow = value;
    }
  },
  smallCaps(formatting, value) {
    if (typeof value === "boolean") {
      formatting.smallCaps = value;
    }
  },
  spacing(formatting, value) {
    if (value === 0) {
      formatting.letterSpacing = 0;
    }
  },
  strike(formatting, value) {
    if (typeof value === "boolean") {
      formatting.strike = value;
    }
  },
  underline(formatting, value) {
    if (value === "none") {
      formatting.underline = false;
    }
  },
  vertAlign(formatting, value) {
    if (value === "baseline") {
      formatting.superscript = false;
      formatting.subscript = false;
    }
  }
};
var RUN_FORMATTING_OVERRIDE_HANDLER_ENTRIES = Object.entries(RUN_FORMATTING_OVERRIDE_HANDLERS);
function applyRunFormattingOverrides(formatting, attrs) {
  for (const [key, handler] of RUN_FORMATTING_OVERRIDE_HANDLER_ENTRIES) {
    handler(formatting, Reflect.get(attrs, key));
  }
}
export {
  applyCharacterStyleToggleFormatting,
  applyRunFormattingOverrides,
  markDefaultBlackTextColorSource,
  mergeRunFormatting
};
