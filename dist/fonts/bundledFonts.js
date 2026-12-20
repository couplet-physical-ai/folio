// src/fonts/bundledFonts.ts
var PACKAGE_TABLE = {
  Amiri: "amiri",
  Arimo: "arimo",
  Caladea: "caladea",
  Carlito: "carlito",
  Cousine: "cousine",
  Lato: "lato",
  Montserrat: "montserrat",
  "Noto Sans Arabic": "noto-sans-arabic",
  "Source Sans 3": "source-sans-3",
  Tinos: "tinos"
};
var FONTSOURCE_PACKAGES = PACKAGE_TABLE;
var BUNDLED_FAMILY_SUBSTITUTES = {
  Amiri: "Arabic script in every family without an Arabic face of its own",
  Arimo: "Arial, and the generic sans-serif",
  Caladea: "Cambria",
  Carlito: "Calibri",
  Cousine: "Courier New, and the generic monospace",
  Lato: "Aptos and Aptos Display",
  Montserrat: "Montserrat and Verdana",
  "Noto Sans Arabic": "Dubai",
  "Source Sans 3": "Segoe UI",
  Tinos: "Times New Roman, and the generic serif"
};
var MEASURED_SUBSETS = [
  "latin",
  "latin-ext",
  "greek",
  "greek-ext",
  "cyrillic",
  "cyrillic-ext",
  "arabic"
];
var BUNDLED_FAMILY_GENERICS = {
  Amiri: "serif",
  Arimo: "sans-serif",
  Caladea: "serif",
  Carlito: "sans-serif",
  Cousine: "monospace",
  Lato: "sans-serif",
  Montserrat: "sans-serif",
  "Noto Sans Arabic": "sans-serif",
  "Source Sans 3": "sans-serif",
  Tinos: "serif"
};
var GENERIC_STAND_INS = {
  serif: "Tinos",
  "sans-serif": "Arimo",
  monospace: "Cousine"
};
var ARABIC_FALLBACK_FAMILY = "Amiri";
var FALLBACK_FAMILIES = {
  "Noto Sans Symbols 2": {
    packageName: "noto-sans-symbols-2",
    subset: "symbols"
  },
  "Noto Sans Math": { packageName: "noto-sans-math", subset: "latin" }
};
var BUNDLED_WEIGHTS = [400, 700];
var BUNDLED_STYLES = [
  "normal",
  "italic"
];
var bundledFontFilePath = ({
  packageName,
  subset,
  weight,
  style,
  format
}) => `files/${packageName}-${subset}-${String(weight)}-${style}.${format}`;
var UNICODE_RANGE_FILE = "unicode.json";
export {
  ARABIC_FALLBACK_FAMILY,
  BUNDLED_FAMILY_GENERICS,
  BUNDLED_FAMILY_SUBSTITUTES,
  BUNDLED_STYLES,
  BUNDLED_WEIGHTS,
  FALLBACK_FAMILIES,
  FONTSOURCE_PACKAGES,
  GENERIC_STAND_INS,
  MEASURED_SUBSETS,
  UNICODE_RANGE_FILE,
  bundledFontFilePath
};
