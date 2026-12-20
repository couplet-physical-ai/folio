// src/utils/colorResolver.ts
import {
  isSchemeColorValue,
  isThemeColor,
  THEME_COLOR_BY_SCHEME_COLOR_VALUE,
  themeColorSlot
} from "@stll/docx-core/model";
import { sliceText } from "./sliceText.js";
var HEX_COLOR_PATTERN = /^#?[0-9A-Fa-f]{3}(?:[0-9A-Fa-f]{3})?(?:[0-9A-Fa-f]{2})?$/u;
function normalizeHexColor(value) {
  if (!value) {
    return;
  }
  return HEX_COLOR_PATTERN.test(value) ? value.replace(/^#/u, "").toUpperCase() : undefined;
}
function isValidHexColor(value) {
  return typeof value === "string" && normalizeHexColor(value) !== undefined;
}
var DEFAULT_THEME_COLORS = {
  dk1: "000000",
  lt1: "FFFFFF",
  dk2: "44546A",
  lt2: "E7E6E6",
  accent1: "4472C4",
  accent2: "ED7D31",
  accent3: "A5A5A5",
  accent4: "FFC000",
  accent5: "5B9BD5",
  accent6: "70AD47",
  hlink: "0563C1",
  folHlink: "954F72"
};
var HIGHLIGHT_COLORS = {
  black: "000000",
  blue: "0000FF",
  cyan: "00FFFF",
  darkBlue: "00008B",
  darkCyan: "008B8B",
  darkGray: "A9A9A9",
  darkGreen: "006400",
  darkMagenta: "8B008B",
  darkRed: "8B0000",
  darkYellow: "808000",
  green: "00FF00",
  lightGray: "D3D3D3",
  magenta: "FF00FF",
  red: "FF0000",
  white: "FFFFFF",
  yellow: "FFFF00",
  none: ""
};
function parseModifierValue(hexValue) {
  if (!hexValue) {
    return 1;
  }
  const parsed = Number.parseInt(hexValue, 16);
  if (Number.isNaN(parsed)) {
    return 1;
  }
  return parsed / 255;
}
function hexToRgb(hex) {
  const normalized = sliceText({
    text: hex.padStart(6, "0"),
    units: "codeUnits",
    end: 6
  });
  const r = Number.parseInt(normalized.slice(0, 2), 16);
  const g = Number.parseInt(normalized.slice(2, 4), 16);
  const b = Number.parseInt(normalized.slice(4, 6), 16);
  return {
    r: Number.isNaN(r) ? 0 : r,
    g: Number.isNaN(g) ? 0 : g,
    b: Number.isNaN(b) ? 0 : b
  };
}
function rgbToHex(r, g, b) {
  const toHex = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}
function applyTint(hex, tint) {
  if (tint <= 0 || tint >= 1) {
    return tint >= 1 ? "FFFFFF" : hex;
  }
  const rgb = hexToRgb(hex);
  return rgbToHex(rgb.r * (1 - tint) + 255 * tint, rgb.g * (1 - tint) + 255 * tint, rgb.b * (1 - tint) + 255 * tint);
}
function applyShade(hex, shade) {
  if (shade <= 0 || shade >= 1) {
    return shade <= 0 ? "000000" : hex;
  }
  const rgb = hexToRgb(hex);
  return rgbToHex(rgb.r * shade, rgb.g * shade, rgb.b * shade);
}
function getThemeColorValue(theme, slot) {
  return theme?.colorScheme?.[slot] ?? DEFAULT_THEME_COLORS[slot];
}
function resolveThemeColorName(colorName) {
  if (isThemeColor(colorName)) {
    return colorName;
  }
  return isSchemeColorValue(colorName) ? THEME_COLOR_BY_SCHEME_COLOR_VALUE[colorName] ?? undefined : undefined;
}
function resolveColor(color, theme, defaultColor = "000000") {
  const safeDefault = normalizeHexColor(defaultColor) ?? "000000";
  if (!color) {
    return `#${safeDefault}`;
  }
  if (color.auto) {
    return `#${safeDefault}`;
  }
  let hexColor;
  if (color.themeColor) {
    const slot = themeColorSlot(color.themeColor);
    if (slot) {
      hexColor = getThemeColorValue(theme, slot);
    } else {
      hexColor = color.rgb ?? defaultColor;
    }
    if (color.themeTint) {
      const tintValue = parseModifierValue(color.themeTint);
      hexColor = applyTint(hexColor, 1 - tintValue);
    } else if (color.themeShade) {
      const shadeValue = parseModifierValue(color.themeShade);
      hexColor = applyShade(hexColor, shadeValue);
    }
  } else if (color.rgb) {
    hexColor = color.rgb === "auto" ? defaultColor : color.rgb;
  } else {
    hexColor = defaultColor;
  }
  return `#${normalizeHexColor(hexColor) ?? safeDefault}`;
}
function resolveColorToHex(color, theme) {
  if (!color || color.auto)
    return;
  if (color.themeColor && theme) {
    return resolveColor(color, theme).slice(1);
  }
  if (color.rgb && color.rgb !== "auto") {
    return normalizeHexColor(color.rgb);
  }
  return;
}
function resolveHighlightColor(highlight) {
  if (!highlight || highlight === "none") {
    return "";
  }
  const hex = HIGHLIGHT_COLORS[highlight];
  return hex ? `#${hex}` : "";
}
function resolveShadingColor(color, theme) {
  if (!color) {
    return "";
  }
  if (color.auto) {
    return "transparent";
  }
  return resolveColor(color, theme);
}
function isBlack(color, theme) {
  if (!color) {
    return false;
  }
  if (color.auto) {
    return true;
  }
  const resolved = resolveColor(color, theme);
  const hex = resolved.replace(/^#/u, "").toLowerCase();
  const rgb = hexToRgb(hex);
  const luminance = (rgb.r + rgb.g + rgb.b) / 3;
  return luminance < 20;
}
function isWhite(color, theme) {
  if (!color) {
    return false;
  }
  const resolved = resolveColor(color, theme);
  const hex = resolved.replace(/^#/u, "").toLowerCase();
  const rgb = hexToRgb(hex);
  const luminance = (rgb.r + rgb.g + rgb.b) / 3;
  return luminance > 235;
}
function getContrastingColor(backgroundColor, theme) {
  if (!backgroundColor) {
    return "#000000";
  }
  const bgResolved = resolveColor(backgroundColor, theme);
  const bgHex = bgResolved.replace(/^#/u, "");
  const bgRgb = hexToRgb(bgHex);
  const luminance = (0.299 * bgRgb.r + 0.587 * bgRgb.g + 0.114 * bgRgb.b) / 255;
  return luminance > 0.5 ? "#000000" : "#FFFFFF";
}
function parseColorString(colorString) {
  if (!colorString) {
    return;
  }
  const normalized = colorString.trim();
  if (normalized.toLowerCase() === "auto") {
    return { auto: true };
  }
  const themeColor = resolveThemeColorName(normalized);
  if (themeColor) {
    return { themeColor };
  }
  const hex = normalized.replace(/^#/u, "").toUpperCase();
  if (/^[0-9A-F]{6}$/iu.test(hex)) {
    return { rgb: hex };
  }
  if (/^[0-9A-F]{3}$/iu.test(hex)) {
    const expanded = hex.split("").map((c) => c + c).join("");
    return { rgb: expanded };
  }
  return {
    rgb: sliceText({ text: hex.padStart(6, "0"), units: "codeUnits", end: 6 })
  };
}
function createThemeColor(themeColor, tint, shade) {
  const result = { themeColor };
  if (tint !== undefined && tint > 0 && tint < 1) {
    result.themeTint = Math.round(tint * 255).toString(16).toUpperCase().padStart(2, "0");
  }
  if (shade !== undefined && shade > 0 && shade < 1) {
    result.themeShade = Math.round(shade * 255).toString(16).toUpperCase().padStart(2, "0");
  }
  return result;
}
function createRgbColor(hex) {
  return { rgb: hex.replace(/^#/u, "").toUpperCase() };
}
function darkenColor(color, theme, percent) {
  const resolved = resolveColor(color, theme);
  const hex = resolved.replace(/^#/u, "");
  const shade = 1 - percent / 100;
  return `#${applyShade(hex, shade)}`;
}
function lightenColor(color, theme, percent) {
  const resolved = resolveColor(color, theme);
  const hex = resolved.replace(/^#/u, "");
  const tint = percent / 100;
  return `#${applyTint(hex, tint)}`;
}
function blendColors(color1, color2, ratio, theme) {
  const resolved1 = resolveColor(color1, theme).replace(/^#/u, "");
  const resolved2 = resolveColor(color2, theme).replace(/^#/u, "");
  const rgb1 = hexToRgb(resolved1);
  const rgb2 = hexToRgb(resolved2);
  const blended = {
    r: Math.round(rgb1.r * (1 - ratio) + rgb2.r * ratio),
    g: Math.round(rgb1.g * (1 - ratio) + rgb2.g * ratio),
    b: Math.round(rgb1.b * (1 - ratio) + rgb2.b * ratio)
  };
  return `#${rgbToHex(blended.r, blended.g, blended.b)}`;
}
function ensureHexPrefix(hex) {
  return hex.startsWith("#") ? hex : `#${hex}`;
}
function resolveHighlightToCss(value) {
  return resolveHighlightColor(value) || ensureHexPrefix(value);
}
var STANDARD_TEXT_COLORS = [
  { name: "Dark Red", hex: "C00000" },
  { name: "Red", hex: "FF0000" },
  { name: "Orange", hex: "FFC000" },
  { name: "Yellow", hex: "FFFF00" },
  { name: "Light Green", hex: "92D050" },
  { name: "Green", hex: "00B050" },
  { name: "Light Blue", hex: "00B0F0" },
  { name: "Blue", hex: "0070C0" },
  { name: "Dark Blue", hex: "002060" },
  { name: "Purple", hex: "7030A0" }
];
var THEME_MATRIX_COLUMNS = [
  { slot: "background1", name: "Background 1" },
  { slot: "text1", name: "Text 1" },
  { slot: "background2", name: "Background 2" },
  { slot: "text2", name: "Text 2" },
  { slot: "accent1", name: "Accent 1" },
  { slot: "accent2", name: "Accent 2" },
  { slot: "accent3", name: "Accent 3" },
  { slot: "accent4", name: "Accent 4" },
  { slot: "accent5", name: "Accent 5" },
  { slot: "accent6", name: "Accent 6" }
];
var THEME_MATRIX_ROWS = [
  { type: "base", value: 0, hexValue: "", labelSuffix: "" },
  { type: "tint", value: 0.8, hexValue: "CC", labelSuffix: ", Lighter 80%" },
  { type: "tint", value: 0.6, hexValue: "99", labelSuffix: ", Lighter 60%" },
  { type: "tint", value: 0.4, hexValue: "66", labelSuffix: ", Lighter 40%" },
  { type: "shade", value: 0.75, hexValue: "BF", labelSuffix: ", Darker 25%" },
  { type: "shade", value: 0.5, hexValue: "80", labelSuffix: ", Darker 50%" }
];
function getThemeTintShadeHex(baseHex, type, fraction) {
  if (type === "tint") {
    return applyTint(baseHex, fraction);
  }
  return applyShade(baseHex, fraction);
}
function generateThemeTintShadeMatrix(colorScheme) {
  const scheme = colorScheme ?? DEFAULT_THEME_COLORS;
  return THEME_MATRIX_ROWS.map((row) => THEME_MATRIX_COLUMNS.map((col) => {
    const slot = themeColorSlot(col.slot);
    const baseHex = slot === undefined ? "000000" : scheme[slot] ?? DEFAULT_THEME_COLORS[slot];
    let hex;
    if (row.type === "base") {
      hex = baseHex.toUpperCase();
    } else if (row.type === "tint") {
      hex = applyTint(baseHex, row.value);
    } else {
      hex = applyShade(baseHex, row.value);
    }
    const cell = {
      hex,
      themeSlot: col.slot,
      label: `${col.name}${row.labelSuffix}`
    };
    if (row.type === "tint" && row.hexValue) {
      cell.tint = row.hexValue;
    } else if (row.type === "shade" && row.hexValue) {
      cell.shade = row.hexValue;
    }
    return cell;
  }));
}
function colorsEqual(color1, color2, theme) {
  if (!color1 && !color2) {
    return true;
  }
  if (!color1 || !color2) {
    return false;
  }
  const resolved1 = resolveColor(color1, theme).toUpperCase();
  const resolved2 = resolveColor(color2, theme).toUpperCase();
  return resolved1 === resolved2;
}
export {
  STANDARD_TEXT_COLORS,
  blendColors,
  colorsEqual,
  createRgbColor,
  createThemeColor,
  darkenColor,
  ensureHexPrefix,
  generateThemeTintShadeMatrix,
  getContrastingColor,
  getThemeTintShadeHex,
  isBlack,
  isValidHexColor,
  isWhite,
  lightenColor,
  parseColorString,
  resolveColor,
  resolveColorToHex,
  resolveHighlightColor,
  resolveHighlightToCss,
  resolveShadingColor
};
