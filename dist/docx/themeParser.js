// src/docx/themeParser.ts
import {
  findChild,
  findChildren,
  getAttribute,
  getChildElements,
  getLocalName,
  parseXmlDocument
} from "./xmlParser.js";
var DEFAULT_COLORS = {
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
var DEFAULT_FONTS = {
  majorFont: {
    latin: "Calibri Light",
    ea: "",
    cs: "",
    fonts: {}
  },
  minorFont: {
    latin: "Calibri",
    ea: "",
    cs: "",
    fonts: {}
  }
};
var DEFAULT_THEME = {
  name: "Office Theme",
  colorScheme: DEFAULT_COLORS,
  fontScheme: DEFAULT_FONTS
};
var COLOR_SLOTS = [
  "dk1",
  "lt1",
  "dk2",
  "lt2",
  "accent1",
  "accent2",
  "accent3",
  "accent4",
  "accent5",
  "accent6",
  "hlink",
  "folHlink"
];
function parseColorElement(element) {
  if (!element) {
    return null;
  }
  const localName = getLocalName(element.name || "");
  switch (localName) {
    case "srgbClr": {
      const val = getAttribute(element, "a", "val") ?? getAttribute(element, null, "val");
      return val ?? null;
    }
    case "sysClr": {
      const lastClr = getAttribute(element, "a", "lastClr") ?? getAttribute(element, null, "lastClr");
      if (lastClr) {
        return lastClr;
      }
      const val = getAttribute(element, "a", "val") ?? getAttribute(element, null, "val");
      switch (val) {
        case "windowText":
        case "menuText":
        case "captionText":
        case "btnText":
          return "000000";
        case "window":
        case "menu":
        case "btnFace":
        case "btnHighlight":
          return "FFFFFF";
        case "highlight":
          return "0078D7";
        case "highlightText":
          return "FFFFFF";
        case "grayText":
          return "808080";
        default:
          return null;
      }
    }
    case "schemeClr": {
      return null;
    }
    default:
      return null;
  }
}
function parseColorScheme(clrScheme) {
  const result = { ...DEFAULT_COLORS };
  if (!clrScheme) {
    return result;
  }
  for (const slot of COLOR_SLOTS) {
    const slotElement = findChild(clrScheme, "a", slot);
    if (slotElement) {
      const children = getChildElements(slotElement);
      if (children.length > 0) {
        const color = parseColorElement(children[0]);
        if (color) {
          result[slot] = color;
        }
      }
    }
  }
  return result;
}
function parseThemeFonts(fontElement) {
  const result = {
    latin: "",
    ea: "",
    cs: "",
    fonts: {}
  };
  if (!fontElement) {
    return result;
  }
  const latinEl = findChild(fontElement, "a", "latin");
  if (latinEl) {
    result.latin = getAttribute(latinEl, "a", "typeface") ?? getAttribute(latinEl, null, "typeface") ?? "";
  }
  const eaEl = findChild(fontElement, "a", "ea");
  if (eaEl) {
    result.ea = getAttribute(eaEl, "a", "typeface") ?? getAttribute(eaEl, null, "typeface") ?? "";
  }
  const csEl = findChild(fontElement, "a", "cs");
  if (csEl) {
    result.cs = getAttribute(csEl, "a", "typeface") ?? getAttribute(csEl, null, "typeface") ?? "";
  }
  const fontElements = findChildren(fontElement, "a", "font");
  for (const font of fontElements) {
    const script = getAttribute(font, "a", "script") ?? getAttribute(font, null, "script");
    const typeface = getAttribute(font, "a", "typeface") ?? getAttribute(font, null, "typeface");
    if (script && typeface) {
      (result.fonts ??= {})[script] = typeface;
    }
  }
  return result;
}
function parseFontScheme(fontScheme) {
  const result = { ...DEFAULT_FONTS };
  if (!fontScheme) {
    return result;
  }
  const majorFontEl = findChild(fontScheme, "a", "majorFont");
  if (majorFontEl) {
    result.majorFont = parseThemeFonts(majorFontEl);
  }
  const minorFontEl = findChild(fontScheme, "a", "minorFont");
  if (minorFontEl) {
    result.minorFont = parseThemeFonts(minorFontEl);
  }
  return result;
}
function parseTheme(themeXml) {
  if (!themeXml) {
    return { ...DEFAULT_THEME };
  }
  try {
    const doc = parseXmlDocument(themeXml);
    if (!doc) {
      return { ...DEFAULT_THEME };
    }
    const themeName = getAttribute(doc, "a", "name") ?? getAttribute(doc, null, "name") ?? "Office Theme";
    const themeElements = findChild(doc, "a", "themeElements");
    const clrScheme = findChild(themeElements, "a", "clrScheme");
    const colorScheme = parseColorScheme(clrScheme);
    const fontSchemeEl = findChild(themeElements, "a", "fontScheme");
    const fontScheme = parseFontScheme(fontSchemeEl);
    return {
      name: themeName,
      colorScheme,
      fontScheme
    };
  } catch {
    return { ...DEFAULT_THEME };
  }
}
function eastAsiaLangToScript(lang) {
  const l = lang.toLowerCase();
  if (l.startsWith("ja")) {
    return "Jpan";
  }
  if (l.startsWith("ko")) {
    return "Hang";
  }
  if (l.startsWith("zh")) {
    if (l.includes("hant") || /-(?:tw|hk|mo)\b/u.test(l)) {
      return "Hant";
    }
    return "Hans";
  }
  return null;
}
function bidiLangToScript(lang) {
  const l = lang.toLowerCase();
  if (l.startsWith("ar")) {
    return "Arab";
  }
  if (l.startsWith("he") || l.startsWith("iw")) {
    return "Hebr";
  }
  if (l.startsWith("th")) {
    return "Thai";
  }
  if (l.startsWith("hi") || l.startsWith("mr") || l.startsWith("ne")) {
    return "Deva";
  }
  return null;
}
function applyThemeFontLang(theme, themeFontLang) {
  if (!theme?.fontScheme || !themeFontLang) {
    return;
  }
  const eaScript = themeFontLang.eastAsia ? eastAsiaLangToScript(themeFontLang.eastAsia) : null;
  const csScript = themeFontLang.bidi ? bidiLangToScript(themeFontLang.bidi) : null;
  for (const font of [theme.fontScheme.majorFont, theme.fontScheme.minorFont]) {
    if (!font) {
      continue;
    }
    if (!font.ea && eaScript && font.fonts?.[eaScript]) {
      font.ea = font.fonts[eaScript];
    }
    if (!font.cs && csScript && font.fonts?.[csScript]) {
      font.cs = font.fonts[csScript];
    }
  }
}
function getThemeColor(theme, slot) {
  if (!theme?.colorScheme) {
    return DEFAULT_COLORS[slot] ?? "000000";
  }
  return theme.colorScheme[slot] ?? DEFAULT_COLORS[slot] ?? "000000";
}
function getMajorFont(theme, script = "latin") {
  if (!theme?.fontScheme?.majorFont) {
    return DEFAULT_FONTS.majorFont?.latin ?? "Calibri Light";
  }
  const majorFont = theme.fontScheme.majorFont;
  if (script === "latin") {
    return majorFont.latin || "Calibri Light";
  }
  if (script === "ea") {
    return majorFont.ea || "";
  }
  if (script === "cs") {
    return majorFont.cs || "";
  }
  if (majorFont.fonts?.[script]) {
    return majorFont.fonts[script];
  }
  return majorFont.latin || "Calibri Light";
}
function getMinorFont(theme, script = "latin") {
  if (!theme?.fontScheme?.minorFont) {
    return DEFAULT_FONTS.minorFont?.latin ?? "Calibri";
  }
  const minorFont = theme.fontScheme.minorFont;
  if (script === "latin") {
    return minorFont.latin || "Calibri";
  }
  if (script === "ea") {
    return minorFont.ea || "";
  }
  if (script === "cs") {
    return minorFont.cs || "";
  }
  if (minorFont.fonts?.[script]) {
    return minorFont.fonts[script];
  }
  return minorFont.latin || "Calibri";
}
function resolveThemeFontRef(theme, themeRef) {
  if (!themeRef) {
    return "Calibri";
  }
  const isMajor = themeRef.toLowerCase().includes("major");
  const isMinor = themeRef.toLowerCase().includes("minor");
  let script = "latin";
  const lowerRef = themeRef.toLowerCase();
  if (lowerRef.includes("eastasia")) {
    script = "ea";
  } else if (lowerRef.includes("bidi") || lowerRef.includes("cs")) {
    script = "cs";
  }
  if (isMajor) {
    return getMajorFont(theme, script);
  } else if (isMinor) {
    return getMinorFont(theme, script);
  }
  return getMinorFont(theme, "latin");
}
function getThemeFonts(theme) {
  const fonts = new Set;
  if (theme?.fontScheme) {
    const { majorFont, minorFont } = theme.fontScheme;
    if (majorFont?.latin) {
      fonts.add(majorFont.latin);
    }
    if (majorFont?.ea) {
      fonts.add(majorFont.ea);
    }
    if (majorFont?.cs) {
      fonts.add(majorFont.cs);
    }
    if (minorFont?.latin) {
      fonts.add(minorFont.latin);
    }
    if (minorFont?.ea) {
      fonts.add(minorFont.ea);
    }
    if (minorFont?.cs) {
      fonts.add(minorFont.cs);
    }
    if (majorFont?.fonts) {
      for (const font of Object.values(majorFont.fonts)) {
        if (font) {
          fonts.add(font);
        }
      }
    }
    if (minorFont?.fonts) {
      for (const font of Object.values(minorFont.fonts)) {
        if (font) {
          fonts.add(font);
        }
      }
    }
  }
  fonts.delete("");
  return Array.from(fonts);
}
function getDefaultTheme() {
  return { ...DEFAULT_THEME };
}
export {
  applyThemeFontLang,
  getDefaultTheme,
  getMajorFont,
  getMinorFont,
  getThemeColor,
  getThemeFonts,
  parseTheme,
  resolveThemeFontRef
};
