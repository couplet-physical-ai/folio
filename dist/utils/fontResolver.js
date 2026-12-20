// src/utils/fontResolver.ts
import { ARABIC_FALLBACK_FAMILY } from "../fonts/bundledFonts.js";
import {
  documentFontInfoOf
} from "../fonts/documentFontFacts.js";
var DEFAULT_SINGLE_LINE_RATIO = 1.15;
var singleLineRatioOf = (lineHeight) => lineHeight.source === "hhea" ? (lineHeight.hheaAscent - lineHeight.hheaDescent + lineHeight.hheaLineGap) / lineHeight.unitsPerEm : lineHeight.ratio;
var JP_MEASURED_LINE_HEIGHT = {
  source: "measured",
  ratio: 1.303,
  note: "Measured against real Word: 10.5pt Japanese body, non-grid section, renders at 13.68pt line pitch."
};
var APTOS_MEASURED_LINE_HEIGHT = {
  source: "measured",
  ratio: 1.2207,
  note: "Measured against real Word: 11pt Aptos body, non-grid section, renders at 13.43pt line pitch."
};
var FONT_MAPPINGS = {
  aptos: {
    googleFont: "Lato",
    category: "sans-serif",
    fallbackStack: ["Aptos", "Lato", "Arial", "Helvetica", "sans-serif"],
    singleLineRatio: singleLineRatioOf(APTOS_MEASURED_LINE_HEIGHT)
  },
  "aptos display": {
    googleFont: "Lato",
    category: "sans-serif",
    fallbackStack: [
      "Aptos Display",
      "Lato",
      "Arial",
      "Helvetica",
      "sans-serif"
    ],
    singleLineRatio: singleLineRatioOf(APTOS_MEASURED_LINE_HEIGHT)
  },
  calibri: {
    googleFont: "Carlito",
    category: "sans-serif",
    fallbackStack: ["Calibri", "Carlito", "Arial", "Helvetica", "sans-serif"],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 1950,
      hheaDescent: -550,
      hheaLineGap: 0,
      unitsPerEm: 2048
    })
  },
  "cambria math": {
    googleFont: null,
    category: "serif",
    fallbackStack: [
      "Cambria Math",
      "Latin Modern Math",
      "STIX Two Math",
      "serif"
    ],
    singleLineRatio: DEFAULT_SINGLE_LINE_RATIO
  },
  cambria: {
    googleFont: "Caladea",
    category: "serif",
    fallbackStack: ["Cambria", "Caladea", "Georgia", "serif"],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 1946,
      hheaDescent: -455,
      hheaLineGap: 0,
      unitsPerEm: 2048
    })
  },
  arial: {
    googleFont: "Arimo",
    category: "sans-serif",
    fallbackStack: ["Arial", "Arimo", "Helvetica", "sans-serif"],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 1854,
      hheaDescent: -434,
      hheaLineGap: 67,
      unitsPerEm: 2048
    })
  },
  "times new roman": {
    googleFont: "Tinos",
    category: "serif",
    fallbackStack: ["Times New Roman", "Tinos", "Times", "serif"],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 1825,
      hheaDescent: -443,
      hheaLineGap: 87,
      unitsPerEm: 2048
    })
  },
  "cg times": {
    googleFont: "Tinos",
    category: "serif",
    fallbackStack: ["Times New Roman", "Tinos", "Times", "serif"],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 1825,
      hheaDescent: -443,
      hheaLineGap: 87,
      unitsPerEm: 2048
    })
  },
  "courier new": {
    googleFont: "Cousine",
    category: "monospace",
    fallbackStack: ["Courier New", "Cousine", "Courier", "monospace"],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 1705,
      hheaDescent: -615,
      hheaLineGap: 0,
      unitsPerEm: 2048
    })
  },
  david: {
    googleFont: "Noto Serif Hebrew",
    category: "serif",
    fallbackStack: ["David", "Noto Serif Hebrew", "Times New Roman", "serif"],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 1505,
      hheaDescent: -510,
      hheaLineGap: 0,
      unitsPerEm: 2048
    })
  },
  georgia: {
    googleFont: "Tinos",
    category: "serif",
    fallbackStack: ["Georgia", "Tinos", "Times New Roman", "serif"],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 1878,
      hheaDescent: -449,
      hheaLineGap: 0,
      unitsPerEm: 2048
    })
  },
  verdana: {
    googleFont: "Montserrat",
    category: "sans-serif",
    fallbackStack: ["Verdana", "Montserrat", "Arimo", "Arial", "sans-serif"],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 2059,
      hheaDescent: -430,
      hheaLineGap: 0,
      unitsPerEm: 2048
    })
  },
  tahoma: {
    googleFont: "Open Sans",
    category: "sans-serif",
    fallbackStack: ["Tahoma", "Open Sans", "Arial", "sans-serif"],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 2049,
      hheaDescent: -423,
      hheaLineGap: 0,
      unitsPerEm: 2048
    })
  },
  "segoe ui": {
    googleFont: "Source Sans 3",
    category: "sans-serif",
    fallbackStack: [
      "Segoe UI",
      "Source Sans 3",
      "Arial",
      "Helvetica",
      "sans-serif"
    ],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 2210,
      hheaDescent: -514,
      hheaLineGap: 0,
      unitsPerEm: 2048
    })
  },
  montserrat: {
    googleFont: "Montserrat",
    category: "sans-serif",
    fallbackStack: ["Montserrat", "Arimo", "Arial", "Helvetica", "sans-serif"],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 968,
      hheaDescent: -251,
      hheaLineGap: 0,
      unitsPerEm: 1000
    })
  },
  "trebuchet ms": {
    googleFont: "Fira Sans",
    category: "sans-serif",
    fallbackStack: ["Trebuchet MS", "Fira Sans", "Arial", "sans-serif"],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 1923,
      hheaDescent: -455,
      hheaLineGap: 0,
      unitsPerEm: 2048
    })
  },
  "comic sans ms": {
    googleFont: "Comic Neue",
    category: "cursive",
    fallbackStack: ["Comic Sans MS", "Comic Neue", "cursive"],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 2257,
      hheaDescent: -597,
      hheaLineGap: 0,
      unitsPerEm: 2048
    })
  },
  impact: {
    googleFont: "Anton",
    category: "sans-serif",
    fallbackStack: ["Impact", "Anton", "Arial Black", "sans-serif"],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 2066,
      hheaDescent: -432,
      hheaLineGap: 0,
      unitsPerEm: 2048
    })
  },
  "palatino linotype": {
    googleFont: "EB Garamond",
    category: "serif",
    fallbackStack: [
      "Palatino Linotype",
      "EB Garamond",
      "Palatino",
      "Georgia",
      "serif"
    ],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 2150,
      hheaDescent: -613,
      hheaLineGap: 0,
      unitsPerEm: 2048
    })
  },
  "book antiqua": {
    googleFont: "EB Garamond",
    category: "serif",
    fallbackStack: [
      "Book Antiqua",
      "EB Garamond",
      "Palatino",
      "Georgia",
      "serif"
    ],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 1891,
      hheaDescent: -578,
      hheaLineGap: 0,
      unitsPerEm: 2048
    })
  },
  garamond: {
    googleFont: "EB Garamond",
    category: "serif",
    fallbackStack: ["Garamond", "EB Garamond", "Georgia", "serif"],
    singleLineRatio: singleLineRatioOf({
      source: "measured",
      ratio: 1.1273,
      note: "Measured at 11pt against a 12.4pt reference-layout line pitch."
    })
  },
  "century gothic": {
    googleFont: "Questrial",
    category: "sans-serif",
    fallbackStack: ["Century Gothic", "Questrial", "Arial", "sans-serif"],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 2060,
      hheaDescent: -451,
      hheaLineGap: 0,
      unitsPerEm: 2048
    })
  },
  "lucida sans": {
    googleFont: "Open Sans",
    category: "sans-serif",
    fallbackStack: ["Lucida Sans", "Open Sans", "Arial", "sans-serif"],
    singleLineRatio: singleLineRatioOf({
      source: "legacy",
      ratio: 1.1655,
      note: "Unverified hand-transcribed ratio; not yet measured against real Word output."
    })
  },
  "lucida console": {
    googleFont: "Cousine",
    category: "monospace",
    fallbackStack: ["Lucida Console", "Cousine", "Courier New", "monospace"],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 1616,
      hheaDescent: -432,
      hheaLineGap: 0,
      unitsPerEm: 2048
    })
  },
  consolas: {
    googleFont: "Inconsolata",
    category: "monospace",
    fallbackStack: [
      "Consolas",
      "Inconsolata",
      "Cousine",
      "Courier New",
      "monospace"
    ],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 1521,
      hheaDescent: -527,
      hheaLineGap: 350,
      unitsPerEm: 2048
    })
  },
  "arial narrow": {
    googleFont: "Arimo",
    category: "sans-serif",
    fallbackStack: [
      "Arial Narrow",
      "Arimo",
      "Arial",
      "Helvetica",
      "sans-serif"
    ],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 1916,
      hheaDescent: -434,
      hheaLineGap: 0,
      unitsPerEm: 2048
    })
  },
  helvetica: {
    googleFont: "Arimo",
    category: "sans-serif",
    fallbackStack: ["Helvetica", "Arimo", "Arial", "sans-serif"],
    singleLineRatio: singleLineRatioOf({
      source: "measured",
      ratio: 1.2,
      note: "Measured at 11pt against a 13.2pt reference-layout line pitch. Helvetica's hhea ascent and descent sum to exactly one em, and that 1.0 ratio is not the rendered pitch, so the formula does not apply here."
    })
  },
  "bookman old style": {
    googleFont: "EB Garamond",
    category: "serif",
    fallbackStack: ["Bookman Old Style", "EB Garamond", "Georgia", "serif"],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 1929,
      hheaDescent: -475,
      hheaLineGap: 0,
      unitsPerEm: 2048
    })
  },
  "franklin gothic book": {
    googleFont: "Libre Franklin",
    category: "sans-serif",
    fallbackStack: [
      "Franklin Gothic Book",
      "Libre Franklin",
      "Arial",
      "sans-serif"
    ],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 1877,
      hheaDescent: -445,
      hheaLineGap: 0,
      unitsPerEm: 2048
    })
  },
  "calibri light": {
    googleFont: "Carlito",
    category: "sans-serif",
    fallbackStack: [
      "Calibri Light",
      "Calibri",
      "Carlito",
      "Arial",
      "sans-serif"
    ],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 1950,
      hheaDescent: -550,
      hheaLineGap: 0,
      unitsPerEm: 2048
    })
  },
  candara: {
    googleFont: "Carlito",
    category: "sans-serif",
    fallbackStack: ["Candara", "Carlito", "Arial", "sans-serif"],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 1484,
      hheaDescent: -564,
      hheaLineGap: 452,
      unitsPerEm: 2048
    })
  },
  constantia: {
    googleFont: "Caladea",
    category: "serif",
    fallbackStack: ["Constantia", "Caladea", "Georgia", "serif"],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 1538,
      hheaDescent: -510,
      hheaLineGap: 452,
      unitsPerEm: 2048
    })
  },
  corbel: {
    googleFont: "Carlito",
    category: "sans-serif",
    fallbackStack: ["Corbel", "Carlito", "Arial", "sans-serif"],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 1523,
      hheaDescent: -525,
      hheaLineGap: 425,
      unitsPerEm: 2048
    })
  },
  symbol: {
    googleFont: null,
    category: "sans-serif",
    fallbackStack: ["Symbol", "Arial", "Helvetica", "sans-serif"],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 2059,
      hheaDescent: -450,
      hheaLineGap: 0,
      unitsPerEm: 2048
    })
  },
  dubai: {
    googleFont: "Noto Sans Arabic",
    category: "sans-serif",
    fallbackStack: ["Dubai", "Noto Sans Arabic", "Arial", "sans-serif"],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 1129,
      hheaDescent: -559,
      hheaLineGap: 0,
      unitsPerEm: 1000
    })
  },
  amiri: {
    googleFont: "Amiri",
    category: "serif",
    fallbackStack: ["Amiri", "Times New Roman", "serif"],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 1124,
      hheaDescent: -634,
      hheaLineGap: 0,
      unitsPerEm: 1000
    })
  },
  "simplified arabic": {
    googleFont: "Noto Naskh Arabic",
    category: "serif",
    fallbackStack: [
      "Simplified Arabic",
      "Noto Naskh Arabic",
      "Times New Roman",
      "serif"
    ],
    singleLineRatio: singleLineRatioOf({
      source: "measured",
      ratio: 1.6582,
      note: "Measured at 11pt against an 18.24pt reference-layout line pitch; the face ships with the office suite, not as a readable font file."
    })
  },
  "sakkal majalla": {
    googleFont: "Noto Naskh Arabic",
    category: "serif",
    fallbackStack: [
      "Sakkal Majalla",
      "Noto Naskh Arabic",
      "Times New Roman",
      "serif"
    ],
    singleLineRatio: singleLineRatioOf({
      source: "measured",
      ratio: 1.3964,
      note: "Measured at 11pt against a 15.36pt reference-layout line pitch; the face ships with the office suite, not as a readable font file."
    })
  },
  frankruehl: {
    googleFont: "Frank Ruhl Libre",
    category: "serif",
    fallbackStack: [
      "FrankRuehl",
      "Frank Ruhl Libre",
      "Times New Roman",
      "serif"
    ],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 1462,
      hheaDescent: -442,
      hheaLineGap: 0,
      unitsPerEm: 2048
    })
  },
  miriam: {
    googleFont: "Miriam Libre",
    category: "sans-serif",
    fallbackStack: ["Miriam", "Miriam Libre", "Arial", "sans-serif"],
    singleLineRatio: singleLineRatioOf({
      source: "hhea",
      hheaAscent: 1546,
      hheaDescent: -512,
      hheaLineGap: 0,
      unitsPerEm: 2048
    })
  },
  "ms mincho": {
    googleFont: "Noto Serif JP",
    category: "serif",
    fallbackStack: ["MS Mincho", "Noto Serif JP", "serif"],
    singleLineRatio: singleLineRatioOf(JP_MEASURED_LINE_HEIGHT)
  },
  "ｍｓ 明朝": {
    googleFont: "Noto Serif JP",
    category: "serif",
    fallbackStack: ["MS Mincho", "ＭＳ 明朝", "Noto Serif JP", "serif"],
    singleLineRatio: singleLineRatioOf(JP_MEASURED_LINE_HEIGHT)
  },
  "ｍｓ ｐ明朝": {
    googleFont: "Noto Serif JP",
    category: "serif",
    fallbackStack: ["MS PMincho", "ＭＳ Ｐ明朝", "Noto Serif JP", "serif"],
    singleLineRatio: singleLineRatioOf(JP_MEASURED_LINE_HEIGHT)
  },
  "ms gothic": {
    googleFont: "Noto Sans JP",
    category: "sans-serif",
    fallbackStack: ["MS Gothic", "Noto Sans JP", "sans-serif"],
    singleLineRatio: singleLineRatioOf(JP_MEASURED_LINE_HEIGHT)
  },
  "ｍｓ ゴシック": {
    googleFont: "Noto Sans JP",
    category: "sans-serif",
    fallbackStack: ["MS Gothic", "ＭＳ ゴシック", "Noto Sans JP", "sans-serif"],
    singleLineRatio: singleLineRatioOf(JP_MEASURED_LINE_HEIGHT)
  },
  "ｍｓ ｐゴシック": {
    googleFont: "Noto Sans JP",
    category: "sans-serif",
    fallbackStack: [
      "MS PGothic",
      "ＭＳ Ｐゴシック",
      "Noto Sans JP",
      "sans-serif"
    ],
    singleLineRatio: singleLineRatioOf(JP_MEASURED_LINE_HEIGHT)
  },
  simhei: {
    googleFont: "Noto Sans SC",
    category: "sans-serif",
    fallbackStack: ["SimHei", "Noto Sans SC", "sans-serif"],
    singleLineRatio: DEFAULT_SINGLE_LINE_RATIO
  },
  simsun: {
    googleFont: "Noto Serif SC",
    category: "serif",
    fallbackStack: ["SimSun", "Noto Serif SC", "serif"],
    singleLineRatio: DEFAULT_SINGLE_LINE_RATIO
  },
  "malgun gothic": {
    googleFont: "Noto Sans KR",
    category: "sans-serif",
    fallbackStack: ["Malgun Gothic", "Noto Sans KR", "sans-serif"],
    singleLineRatio: DEFAULT_SINGLE_LINE_RATIO
  },
  宋体: {
    googleFont: "Noto Serif SC",
    category: "serif",
    fallbackStack: ["SimSun", "宋体", "Noto Serif SC", "serif"],
    singleLineRatio: DEFAULT_SINGLE_LINE_RATIO
  },
  黑体: {
    googleFont: "Noto Sans SC",
    category: "sans-serif",
    fallbackStack: ["SimHei", "黑体", "Noto Sans SC", "sans-serif"],
    singleLineRatio: DEFAULT_SINGLE_LINE_RATIO
  },
  微软雅黑: {
    googleFont: "Noto Sans SC",
    category: "sans-serif",
    fallbackStack: [
      "Microsoft YaHei",
      "微软雅黑",
      "Noto Sans SC",
      "sans-serif"
    ],
    singleLineRatio: DEFAULT_SINGLE_LINE_RATIO
  },
  等线: {
    googleFont: "Noto Sans SC",
    category: "sans-serif",
    fallbackStack: ["DengXian", "等线", "Noto Sans SC", "sans-serif"],
    singleLineRatio: DEFAULT_SINGLE_LINE_RATIO
  },
  仿宋: {
    googleFont: "Noto Serif SC",
    category: "serif",
    fallbackStack: ["FangSong", "仿宋", "Noto Serif SC", "serif"],
    singleLineRatio: DEFAULT_SINGLE_LINE_RATIO
  },
  楷体: {
    googleFont: "Noto Serif SC",
    category: "serif",
    fallbackStack: ["KaiTi", "楷体", "Noto Serif SC", "serif"],
    singleLineRatio: DEFAULT_SINGLE_LINE_RATIO
  },
  新細明體: {
    googleFont: "Noto Serif TC",
    category: "serif",
    fallbackStack: ["PMingLiU", "新細明體", "Noto Serif TC", "serif"],
    singleLineRatio: DEFAULT_SINGLE_LINE_RATIO
  },
  細明體: {
    googleFont: "Noto Serif TC",
    category: "serif",
    fallbackStack: ["MingLiU", "細明體", "Noto Serif TC", "serif"],
    singleLineRatio: DEFAULT_SINGLE_LINE_RATIO
  },
  微軟正黑體: {
    googleFont: "Noto Sans TC",
    category: "sans-serif",
    fallbackStack: [
      "Microsoft JhengHei",
      "微軟正黑體",
      "Noto Sans TC",
      "sans-serif"
    ],
    singleLineRatio: DEFAULT_SINGLE_LINE_RATIO
  },
  標楷體: {
    googleFont: "Noto Serif TC",
    category: "serif",
    fallbackStack: ["DFKai-SB", "標楷體", "Noto Serif TC", "serif"],
    singleLineRatio: DEFAULT_SINGLE_LINE_RATIO
  },
  "맑은 고딕": {
    googleFont: "Noto Sans KR",
    category: "sans-serif",
    fallbackStack: ["Malgun Gothic", "맑은 고딕", "Noto Sans KR", "sans-serif"],
    singleLineRatio: DEFAULT_SINGLE_LINE_RATIO
  },
  굴림: {
    googleFont: "Noto Sans KR",
    category: "sans-serif",
    fallbackStack: ["Gulim", "굴림", "Noto Sans KR", "sans-serif"],
    singleLineRatio: DEFAULT_SINGLE_LINE_RATIO
  },
  돋움: {
    googleFont: "Noto Sans KR",
    category: "sans-serif",
    fallbackStack: ["Dotum", "돋움", "Noto Sans KR", "sans-serif"],
    singleLineRatio: DEFAULT_SINGLE_LINE_RATIO
  },
  바탕: {
    googleFont: "Noto Serif KR",
    category: "serif",
    fallbackStack: ["Batang", "바탕", "Noto Serif KR", "serif"],
    singleLineRatio: DEFAULT_SINGLE_LINE_RATIO
  },
  궁서: {
    googleFont: "Noto Serif KR",
    category: "serif",
    fallbackStack: ["Gungsuh", "궁서", "Noto Serif KR", "serif"],
    singleLineRatio: DEFAULT_SINGLE_LINE_RATIO
  }
};
var DEFAULT_FALLBACKS = {
  "sans-serif": "Arial, Helvetica, sans-serif",
  serif: "Times New Roman, Times, serif",
  monospace: "Courier New, Courier, monospace",
  cursive: "cursive",
  fantasy: "fantasy",
  "system-ui": "system-ui, sans-serif"
};
function detectFontCategory(fontName) {
  const lower = fontName.toLowerCase();
  if (lower.includes("mono") || lower.includes("courier") || lower.includes("consolas") || lower.includes("console") || lower.includes("code") || lower.includes("terminal")) {
    return "monospace";
  }
  if (lower.includes("times") || lower.includes("georgia") || lower.includes("garamond") || lower.includes("palatino") || lower.includes("baskerville") || lower.includes("bodoni") || lower.includes("cambria") || lower.includes("mincho") || lower.includes("明朝") || lower.includes("明體") || lower.includes("宋") || lower.includes("ming") || lower.includes("song") || lower.includes("serif")) {
    return "serif";
  }
  if (lower.includes("script") || lower.includes("cursive") || lower.includes("comic") || lower.includes("brush") || lower.includes("hand")) {
    return "cursive";
  }
  return "sans-serif";
}
var categoryFromDocumentFacts = (fontName, documentFontFacts) => {
  const font = documentFontInfoOf(fontName, documentFontFacts);
  if (font?.pitch === "fixed") {
    return "monospace";
  }
  switch (font?.family) {
    case "decorative":
      return "fantasy";
    case "modern":
      return "monospace";
    case "roman":
      return "serif";
    case "script":
      return "cursive";
    case "swiss":
      return "sans-serif";
    case "auto":
    case undefined:
      return detectFontCategory(fontName);
  }
};
var KOREAN_CHARSETS = new Set(["81", "82"]);
var serifHangulStandIn = (fontName, documentFontFacts) => {
  const font = documentFontInfoOf(fontName, documentFontFacts);
  const charset = font?.charset?.val?.trim().toLowerCase();
  if (font?.family !== "roman" || font.pitch === "fixed" || charset === undefined || !KOREAN_CHARSETS.has(charset)) {
    return;
  }
  return FONT_MAPPINGS["바탕"];
};
var ansiVariableStandIn = (fontName, documentFontFacts) => {
  const style = documentFontInfoOf(fontName, documentFontFacts)?.latinStyle;
  switch (style) {
    case "normal-sans":
      return FONT_MAPPINGS["calibri"];
    case "obtuse-square-cove":
      return FONT_MAPPINGS["cambria"];
    case undefined:
      return;
    default:
      return style;
  }
};
var CJK_FONT_ALIASES = {
  "microsoft yahei": "微软雅黑",
  dengxian: "等线",
  fangsong: "仿宋",
  kaiti: "楷体",
  pmingliu: "新細明體",
  mingliu: "細明體",
  "microsoft jhenghei": "微軟正黑體",
  "dfkai-sb": "標楷體",
  gulim: "굴림",
  dotum: "돋움",
  batang: "바탕",
  gungsuh: "궁서",
  meiryo: "ms gothic",
  メイリオ: "ms gothic",
  "yu gothic": "ms gothic",
  游ゴシック: "ms gothic",
  "yu mincho": "ms mincho",
  游明朝: "ms mincho"
};
var CJK_NOTO_FAMILIES = new Set([
  "Noto Serif JP",
  "Noto Sans JP",
  "Noto Serif SC",
  "Noto Sans SC",
  "Noto Serif TC",
  "Noto Sans TC",
  "Noto Serif KR",
  "Noto Sans KR"
]);
function isCjkFont(family) {
  const normalizedName = family.trim().toLowerCase();
  const mapping = FONT_MAPPINGS[CJK_FONT_ALIASES[normalizedName] ?? normalizedName];
  return typeof mapping?.googleFont === "string" && CJK_NOTO_FAMILIES.has(mapping.googleFont);
}
var CJK_FALLBACK_FONT_FAMILY = "MS Mincho";
var ARABIC_FALLBACK = `"${ARABIC_FALLBACK_FAMILY}"`;
var ARABIC_FACES = new Set([ARABIC_FALLBACK_FAMILY, "Noto Sans Arabic", "Noto Naskh Arabic"].map((family) => family.toLowerCase()));
var isArabicFace = (family) => ARABIC_FACES.has(family.toLowerCase());
var TRAILING_GENERIC = /,\s*(?<generic>sans-serif|serif|monospace|cursive)\s*$/u;
var withArabicFallback = (stack, script) => {
  const ordered = script === "Arab" ? orderFallbackStackForScript(parseFontFamilyList(stack), script).map(quoteFontName).join(", ") : stack;
  if (parseFontFamilyList(ordered).some((family) => family.toLowerCase() === ARABIC_FALLBACK_FAMILY.toLowerCase())) {
    return ordered;
  }
  return TRAILING_GENERIC.test(ordered) ? ordered.replace(TRAILING_GENERIC, `, ${ARABIC_FALLBACK}, $<generic>`) : `${ordered}, ${ARABIC_FALLBACK}`;
};
function orderFallbackStackForScript(stack, script) {
  const [primary, ...rest] = stack;
  if (script !== "Arab" || primary === undefined || isArabicFace(primary)) {
    return stack;
  }
  const arabic = rest.filter(isArabicFace);
  return [
    primary,
    ...arabic.length === 0 ? [ARABIC_FALLBACK_FAMILY] : arabic,
    ...rest.filter((family) => !isArabicFace(family))
  ];
}
var googleFontsEnabled = true;
var setGoogleFontsEnabled = (enabled) => {
  googleFontsEnabled = enabled;
};
var getGoogleFontsEnabled = () => googleFontsEnabled;
var resolveStandInFont = ({
  docxFontName,
  leadFamily,
  standIn,
  googleFont,
  script
}) => ({
  googleFont,
  cssFallback: withArabicFallback(dedupeFontFamilies([leadFamily, ...standIn.fallbackStack]).map(quoteFontName).join(", "), script),
  originalFont: docxFontName,
  hasGoogleEquivalent: googleFont !== null,
  singleLineRatio: standIn.singleLineRatio
});
function resolveFontFamily(docxFontName, options = {}) {
  const {
    alternateFontName,
    embeddedFontFamilyMap,
    documentFontFacts,
    script
  } = options;
  const normalizedName = docxFontName.trim().toLowerCase();
  const scopedFamily = embeddedFontFamilyMap?.get(docxFontName) ?? null;
  const aliasTarget = CJK_FONT_ALIASES[normalizedName];
  const mapping = FONT_MAPPINGS[aliasTarget ?? normalizedName];
  if (mapping) {
    const fallbackStack = aliasTarget && !mapping.fallbackStack.some((f) => f.toLowerCase() === normalizedName) ? [docxFontName, ...mapping.fallbackStack] : mapping.fallbackStack;
    const primaryStack = scopedFamily ? [
      scopedFamily,
      ...fallbackStack.filter((f) => f.toLowerCase() !== normalizedName)
    ] : fallbackStack;
    if (alternateFontName === undefined || alternateFontName.trim().length === 0 || alternateFontName.trim().toLowerCase() === normalizedName) {
      return {
        googleFont: googleFontsEnabled ? mapping.googleFont : null,
        cssFallback: withArabicFallback(primaryStack.map(quoteFontName).join(", "), script),
        originalFont: docxFontName,
        hasGoogleEquivalent: googleFontsEnabled && mapping.googleFont !== null,
        singleLineRatio: mapping.singleLineRatio
      };
    }
    const alternate = resolveFontFamily(alternateFontName, {
      embeddedFontFamilyMap,
      documentFontFacts
    });
    const category = mapping.category;
    const concreteStack = dedupeFontFamilies([
      scopedFamily ?? docxFontName,
      ...parseFontFamilyList(alternate.cssFallback),
      ...primaryStack
    ]).filter((family) => !isCssGenericFontFamily(family));
    const cssFallback = withArabicFallback([...concreteStack, category].map(quoteFontName).join(", "), script);
    return {
      googleFont: googleFontsEnabled ? mapping.googleFont : null,
      cssFallback,
      originalFont: docxFontName,
      hasGoogleEquivalent: googleFontsEnabled && mapping.googleFont !== null,
      singleLineRatio: mapping.singleLineRatio
    };
  }
  const alternateName = alternateFontName?.trim();
  if (alternateName && alternateName.toLowerCase() !== normalizedName) {
    const alternate = resolveFontFamily(alternateName, {
      embeddedFontFamilyMap,
      documentFontFacts
    });
    const category = categoryFromDocumentFacts(docxFontName, documentFontFacts);
    const concreteStack = dedupeFontFamilies([
      scopedFamily ?? docxFontName,
      ...parseFontFamilyList(alternate.cssFallback)
    ]).filter((family) => !isCssGenericFontFamily(family));
    return {
      googleFont: googleFontsEnabled ? alternate.googleFont : null,
      cssFallback: withArabicFallback([...concreteStack, category].map(quoteFontName).join(", "), script),
      originalFont: docxFontName,
      hasGoogleEquivalent: googleFontsEnabled && alternate.hasGoogleEquivalent,
      singleLineRatio: alternate.singleLineRatio
    };
  }
  const serifHangul = serifHangulStandIn(docxFontName, documentFontFacts);
  if (serifHangul !== undefined) {
    return resolveStandInFont({
      docxFontName,
      leadFamily: scopedFamily ?? docxFontName,
      standIn: serifHangul,
      googleFont: googleFontsEnabled ? serifHangul.googleFont : null,
      script
    });
  }
  if (scopedFamily === null) {
    const ansiVariable = ansiVariableStandIn(docxFontName, documentFontFacts);
    if (ansiVariable !== undefined) {
      return resolveStandInFont({
        docxFontName,
        leadFamily: docxFontName,
        standIn: ansiVariable,
        googleFont: null,
        script
      });
    }
  }
  const category = categoryFromDocumentFacts(docxFontName, documentFontFacts);
  const defaultFallback = DEFAULT_FALLBACKS[category];
  return {
    googleFont: null,
    cssFallback: withArabicFallback(`${quoteFontName(scopedFamily ?? docxFontName)}, ${defaultFallback}`, script),
    originalFont: docxFontName,
    hasGoogleEquivalent: false,
    singleLineRatio: DEFAULT_SINGLE_LINE_RATIO
  };
}
var isCssGenericFontFamily = (family) => /^(?:sans-serif|serif|monospace|cursive|fantasy|system-ui)$/u.test(family.trim().toLowerCase());
var dedupeFontFamilies = (families) => {
  const seen = new Set;
  const result = [];
  for (const family of families) {
    const normalized = family.trim().toLowerCase();
    if (!normalized || seen.has(normalized)) {
      continue;
    }
    seen.add(normalized);
    result.push(family.trim());
  }
  return result;
};
var CSS_NEWLINE_ESCAPES = {
  "\n": "\\a ",
  "\r": "\\d ",
  "\f": "\\c "
};
function escapeQuotedFontName(fontName) {
  return fontName.replace(/["\\]/g, "\\$&").replace(/[\n\r\f]/g, (char) => CSS_NEWLINE_ESCAPES[char] ?? char);
}
function quoteFontName(fontName) {
  if ([
    "serif",
    "sans-serif",
    "monospace",
    "cursive",
    "fantasy",
    "system-ui"
  ].includes(fontName.toLowerCase())) {
    return fontName;
  }
  if (/[\s,'"()]/.test(fontName)) {
    return `"${escapeQuotedFontName(fontName)}"`;
  }
  return fontName;
}
var CSS_NEWLINE_UNESCAPES = {
  a: `
`,
  A: `
`,
  d: "\r",
  D: "\r",
  c: "\f",
  C: "\f"
};
function parseFontFamilyList(list) {
  const families = [];
  let current = "";
  let quote = null;
  let quoted = false;
  const push = () => {
    const name = quoted ? current : current.trim();
    if (name) {
      families.push(name);
    }
    current = "";
    quoted = false;
  };
  for (let index = 0;index < list.length; index += 1) {
    const char = list[index];
    if (quote === null) {
      if (char === ",") {
        push();
      } else if (quoted) {
        continue;
      } else if ((char === '"' || char === "'") && current.trim() === "") {
        quote = char;
        current = "";
      } else {
        current += char;
      }
      continue;
    }
    if (char === quote) {
      quote = null;
      quoted = true;
      continue;
    }
    if (char !== "\\") {
      current += char;
      continue;
    }
    const escaped = list[index + 1];
    if (escaped === undefined) {
      continue;
    }
    index += 1;
    const newline = CSS_NEWLINE_UNESCAPES[escaped];
    if (newline === undefined) {
      current += escaped;
      continue;
    }
    current += newline;
    if (list[index + 1] === " ") {
      index += 1;
    }
  }
  push();
  return families;
}
function resolveThemeFont(themeRef, fontScheme) {
  if (!fontScheme) {
    return null;
  }
  const isMajor = themeRef.toLowerCase().startsWith("major");
  const themeFont = isMajor ? fontScheme.majorFont : fontScheme.minorFont;
  if (!themeFont) {
    return null;
  }
  const ref = themeRef.toLowerCase();
  if (ref.includes("eastasia") || ref.includes("ea")) {
    return themeFont.ea ?? themeFont.latin ?? null;
  }
  if (ref.includes("cs") || ref.includes("bidi")) {
    return themeFont.cs ?? themeFont.latin ?? null;
  }
  return themeFont.latin ?? null;
}
function getGoogleFontsToLoad(docxFonts) {
  const googleFonts = new Set;
  for (const font of docxFonts) {
    const resolved = resolveFontFamily(font);
    if (resolved.googleFont) {
      googleFonts.add(resolved.googleFont);
    }
  }
  return Array.from(googleFonts);
}
function buildFontFamilyString(fonts, category = "sans-serif") {
  const quoted = fonts.map(quoteFontName);
  const parts = [...quoted];
  if (!parts.some((p) => p.toLowerCase() === category)) {
    parts.push(category);
  }
  return parts.join(", ");
}
function getGoogleFontEquivalent(docxFontName) {
  return resolveFontFamily(docxFontName).googleFont;
}
function hasGoogleFontEquivalent(docxFontName) {
  if (!googleFontsEnabled) {
    return false;
  }
  const normalizedName = docxFontName.trim().toLowerCase();
  const aliasTarget = CJK_FONT_ALIASES[normalizedName];
  const mapping = FONT_MAPPINGS[aliasTarget ?? normalizedName];
  return mapping !== undefined && mapping.googleFont !== null;
}
export {
  CJK_FALLBACK_FONT_FAMILY,
  DEFAULT_SINGLE_LINE_RATIO,
  buildFontFamilyString,
  getGoogleFontEquivalent,
  getGoogleFontsEnabled,
  getGoogleFontsToLoad,
  hasGoogleFontEquivalent,
  isCjkFont,
  orderFallbackStackForScript,
  parseFontFamilyList,
  resolveFontFamily,
  resolveThemeFont,
  setGoogleFontsEnabled
};
