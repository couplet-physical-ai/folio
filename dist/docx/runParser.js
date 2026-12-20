// src/docx/runParser.ts
import { DRAWING_RAW_XML_MODES } from "@stll/docx-core/model";
import { parseHorizontalScalePercent } from "../utils/horizontalScale.js";
import { sliceText } from "../utils/sliceText.js";
import {
  attributeRemainder,
  NO_MODELLED_ATTRIBUTES
} from "./attributeRemainder.js";
import { isMisplacedAutomaticNoteMark } from "./automaticNoteMarkImport.js";
import { parseChartPreview } from "./chartPreview.js";
import {
  CAPTURE,
  dispatchChildrenWithContext,
  keptUnless,
  ownedElsewhere,
  sequencePositions
} from "./containerChildren.js";
import { parseDiagramPreview } from "./diagramPreview.js";
import { parseFieldState } from "./fieldState.js";
import { isGroupDrawing, parseGroupDrawing } from "./groupDrawingParser.js";
import { parseImage } from "./imageParser.js";
import { imageRawXmlFingerprint } from "./imageRawXml.js";
import {
  EmphasisMarkSchema,
  FontHintSchema,
  FontThemeSchema,
  HighlightColorSchema,
  narrowEnum,
  PositionalTabAlignmentSchema,
  PositionalTabLeaderSchema,
  PositionalTabRelativeToSchema,
  TextEffectSchema,
  UnderlineStyleSchema
} from "./parserEnums.js";
import { preserveRunChild } from "./preservedRunContent.js";
import { standalonePreviewLedger } from "./previewBudget.js";
import { parseBoundaryJoins } from "./reviewResolutionProvenance.js";
import {
  isEmptyRunPropertiesAttribute,
  omitsPreviousRunProperties,
  retainsEmptyRunProperties
} from "./runPropertyPresence.js";
import { parseShading } from "./shadingParser.js";
import { captureShapeAlternateContent } from "./shapeAlternateContent.js";
import {
  parseShapeFromDrawing,
  shouldPreserveRawShapeDrawing
} from "./shapeParser.js";
import { isTextBoxDrawing } from "./textBoxParser.js";
import { parseThemeColorAttribute } from "./themeColorAttribute.js";
import { resolveThemeFontRef } from "./themeParser.js";
import { parsePropertyChangeInfo } from "./trackedChangeInfo.js";
import { captureVerbatimXml } from "./verbatimCapture.js";
import {
  parseVmlImageContent,
  shouldPreserveRawVmlPict
} from "./vmlImageParser.js";
import {
  cloneWithXmlnsDeclarations,
  findChild,
  findChildren,
  getAttribute,
  getAttributeByNamespaceUri,
  getChildElements,
  getLocalName,
  getNamespaceUri,
  getTextContent,
  mergeXmlnsDeclarations,
  parseBooleanElement,
  parseNumericAttribute,
  parseOnOffAttribute,
  selectAlternateContentBranch,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
var MAX_LANGUAGE_TAG_LENGTH = 35;
var truncateLanguageTag = (value) => value === undefined ? undefined : sliceText({
  text: value,
  units: "codeUnits",
  end: MAX_LANGUAGE_TAG_LENGTH
});
function parseColorValue({
  rgb,
  themeColor,
  themeTint,
  themeShade,
  element
}) {
  const color = {};
  if (rgb && rgb !== "auto") {
    color.rgb = rgb;
  } else if (rgb === "auto") {
    color.auto = true;
  }
  const parsedThemeColor = parseThemeColorAttribute({
    raw: themeColor,
    element
  });
  if (parsedThemeColor !== undefined) {
    color.themeColor = parsedThemeColor;
  }
  if (themeTint) {
    color.themeTint = themeTint;
  }
  if (themeShade) {
    color.themeShade = themeShade;
  }
  return color;
}
var RUN_PROPERTY_OWNERS = {
  run: "run",
  paragraphMark: "paragraphMark",
  paragraphMarkOriginal: "paragraphMarkOriginal",
  standalone: "standalone"
};
var OWNED_BY_A_SIBLING_RECORD = {
  run: {
    rPrChange: ownedElsewhere({
      container: "run-properties",
      child: "rPrChange",
      reader: "runParser#parseRun"
    })
  },
  paragraphMark: {
    rPrChange: ownedElsewhere({
      container: "run-properties",
      child: "rPrChange",
      reader: "paragraphParser#parseParagraphMarkPropertyChange"
    }),
    specVanish: ownedElsewhere({
      container: "run-properties",
      child: "specVanish",
      reader: "paragraphProperties#parseParagraphProperties"
    }),
    ins: ownedElsewhere({
      container: "run-properties",
      child: "ins",
      reader: "paragraphProperties#parseParagraphProperties"
    }),
    del: ownedElsewhere({
      container: "run-properties",
      child: "del",
      reader: "paragraphProperties#parseParagraphProperties"
    }),
    moveFrom: ownedElsewhere({
      container: "run-properties",
      child: "moveFrom",
      reader: "paragraphProperties#parseParagraphProperties"
    }),
    moveTo: ownedElsewhere({
      container: "run-properties",
      child: "moveTo",
      reader: "paragraphProperties#parseParagraphProperties"
    })
  },
  paragraphMarkOriginal: {
    specVanish: ownedElsewhere({
      container: "run-properties",
      child: "specVanish",
      reader: "paragraphParser#parseParagraphMarkPropertyChange"
    })
  },
  standalone: {}
};
var lastOccurrences = (rPr) => {
  if (!rPr.elements || rPr.elements.length < 2)
    return;
  const winner = new Map;
  for (const child of rPr.elements) {
    if (child.type !== "element")
      continue;
    const namespace = getNamespaceUri(child);
    if (namespace !== undefined && !WORDPROCESSINGML_NAMESPACE_URIS.has(namespace)) {
      continue;
    }
    winner.set(getLocalName(child.name), child);
  }
  return winner;
};
var readLastOccurrenceOnly = (read) => (child, context) => context.winner === undefined || context.winner.get(getLocalName(child.name)) === child ? read(child, context) : undefined;
var readToggle = (field) => readLastOccurrenceOnly((child, { formatting }) => {
  formatting[field] = parseBooleanElement(child);
});
var readNumericVal = (field) => readLastOccurrenceOnly((child, { formatting }) => {
  const val = parseNumericAttribute(child, "w", "val");
  if (val !== undefined) {
    formatting[field] = val;
  }
  return keptUnless(val !== undefined);
});
var isBaselineVertAlign = (vertAlign) => vertAlign === "baseline";
var readFontFamily = (rFonts, theme, formatting) => {
  const fontFamily = {};
  const ascii = getAttribute(rFonts, "w", "ascii");
  if (ascii) {
    fontFamily.ascii = ascii;
  }
  const hAnsi = getAttribute(rFonts, "w", "hAnsi");
  if (hAnsi) {
    fontFamily.hAnsi = hAnsi;
  }
  const eastAsia = getAttribute(rFonts, "w", "eastAsia");
  if (eastAsia) {
    fontFamily.eastAsia = eastAsia;
  }
  const csFont = getAttribute(rFonts, "w", "cs");
  if (csFont) {
    fontFamily.cs = csFont;
  }
  const hint = narrowEnum(getAttribute(rFonts, "w", "hint"), FontHintSchema);
  if (hint) {
    fontFamily.hint = hint;
  }
  const asciiTheme = narrowEnum(getAttribute(rFonts, "w", "asciiTheme"), FontThemeSchema);
  if (asciiTheme) {
    fontFamily.asciiTheme = asciiTheme;
    if (theme && !fontFamily.ascii) {
      const resolved = resolveThemeFontRef(theme, asciiTheme);
      if (resolved) {
        fontFamily.ascii = resolved;
      }
    }
  }
  const hAnsiTheme = narrowEnum(getAttribute(rFonts, "w", "hAnsiTheme"), FontThemeSchema);
  if (hAnsiTheme) {
    fontFamily.hAnsiTheme = hAnsiTheme;
    if (theme && !fontFamily.hAnsi) {
      const resolved = resolveThemeFontRef(theme, hAnsiTheme);
      if (resolved) {
        fontFamily.hAnsi = resolved;
      }
    }
  }
  const eastAsiaTheme = narrowEnum(getAttribute(rFonts, "w", "eastAsiaTheme"), FontThemeSchema);
  if (eastAsiaTheme) {
    fontFamily.eastAsiaTheme = eastAsiaTheme;
    if (theme && !fontFamily.eastAsia) {
      const resolved = resolveThemeFontRef(theme, eastAsiaTheme);
      if (resolved) {
        fontFamily.eastAsia = resolved;
      }
    }
  }
  const csTheme = narrowEnum(getAttribute(rFonts, "w", "cstheme"), FontThemeSchema);
  if (csTheme) {
    fontFamily.csTheme = csTheme;
    if (theme && !fontFamily.cs) {
      const resolved = resolveThemeFontRef(theme, csTheme);
      if (resolved) {
        fontFamily.cs = resolved;
      }
    }
  }
  if (Object.keys(fontFamily).length === 0) {
    return false;
  }
  formatting.fontFamily = fontFamily;
  return true;
};
var readUnderline = (u, formatting) => {
  const style = narrowEnum(getAttribute(u, "w", "val"), UnderlineStyleSchema);
  if (!style) {
    return false;
  }
  formatting.underline = { style };
  const colorVal = getAttribute(u, "w", "color");
  const themeColor = getAttribute(u, "w", "themeColor");
  if (colorVal || themeColor) {
    formatting.underline.color = parseColorValue({
      rgb: colorVal,
      themeColor,
      themeTint: getAttribute(u, "w", "themeTint"),
      themeShade: getAttribute(u, "w", "themeShade"),
      element: u.name ?? "w:u"
    });
  }
  return true;
};
var readLanguage = (lang, formatting) => {
  const val = truncateLanguageTag(getAttributeByNamespaceUri(lang, WORDPROCESSINGML_NAMESPACE_URIS, "val") || undefined);
  const eastAsia = truncateLanguageTag(getAttributeByNamespaceUri(lang, WORDPROCESSINGML_NAMESPACE_URIS, "eastAsia") || undefined);
  const bidi = truncateLanguageTag(getAttributeByNamespaceUri(lang, WORDPROCESSINGML_NAMESPACE_URIS, "bidi") || undefined);
  if (!val && !eastAsia && !bidi) {
    return false;
  }
  formatting.language = {
    ...val ? { val } : {},
    ...eastAsia ? { eastAsia } : {},
    ...bidi ? { bidi } : {}
  };
  return true;
};
var RUN_PROPERTY_BASE_HANDLERS = {
  ins: CAPTURE,
  del: CAPTURE,
  moveFrom: CAPTURE,
  moveTo: CAPTURE,
  rStyle: readLastOccurrenceOnly((child, { formatting }) => {
    const val = getAttribute(child, "w", "val");
    if (val) {
      formatting.styleId = val;
    }
    return keptUnless(Boolean(val));
  }),
  rFonts: readLastOccurrenceOnly((child, { formatting, theme }) => keptUnless(readFontFamily(child, theme, formatting))),
  b: readToggle("bold"),
  bCs: readToggle("boldCs"),
  i: readToggle("italic"),
  iCs: readToggle("italicCs"),
  caps: readToggle("allCaps"),
  smallCaps: readToggle("smallCaps"),
  strike: readToggle("strike"),
  dstrike: readToggle("doubleStrike"),
  outline: readToggle("outline"),
  shadow: readToggle("shadow"),
  emboss: readToggle("emboss"),
  imprint: readToggle("imprint"),
  noProof: readToggle("noProof"),
  vanish: readToggle("hidden"),
  rtl: readToggle("rtl"),
  cs: readToggle("cs"),
  snapToGrid: CAPTURE,
  webHidden: CAPTURE,
  color: readLastOccurrenceOnly((child, { formatting }) => {
    const color = parseColorValue({
      rgb: getAttribute(child, "w", "val"),
      themeColor: getAttribute(child, "w", "themeColor"),
      themeTint: getAttribute(child, "w", "themeTint"),
      themeShade: getAttribute(child, "w", "themeShade"),
      element: child.name ?? "w:color"
    });
    if (Object.keys(color).length === 0) {
      return CAPTURE;
    }
    formatting.color = color;
    return;
  }),
  spacing: readNumericVal("spacing"),
  w: readLastOccurrenceOnly((child, { formatting }) => {
    const val = parseHorizontalScalePercent(getAttribute(child, "w", "val"));
    if (val !== undefined) {
      formatting.scale = val;
    }
    return keptUnless(val !== undefined);
  }),
  kern: readNumericVal("kerning"),
  position: readNumericVal("position"),
  sz: readNumericVal("fontSize"),
  szCs: readNumericVal("fontSizeCs"),
  highlight: readLastOccurrenceOnly((child, { formatting }) => {
    const val = narrowEnum(getAttribute(child, "w", "val"), HighlightColorSchema);
    if (val) {
      formatting.highlight = val;
    }
    return keptUnless(Boolean(val));
  }),
  u: readLastOccurrenceOnly((child, { formatting }) => keptUnless(readUnderline(child, formatting))),
  effect: readLastOccurrenceOnly((child, { formatting }) => {
    const val = narrowEnum(getAttribute(child, "w", "val"), TextEffectSchema);
    if (val) {
      formatting.effect = val;
    }
    return keptUnless(Boolean(val));
  }),
  bdr: CAPTURE,
  shd: readLastOccurrenceOnly((child, { formatting }) => {
    const shading = parseShading(child);
    if (shading) {
      formatting.shading = shading;
    }
    return keptUnless(shading !== undefined);
  }),
  fitText: CAPTURE,
  vertAlign: readLastOccurrenceOnly((child, { formatting }) => {
    const val = getAttribute(child, "w", "val");
    if (val === "superscript" || val === "subscript" || val === "baseline") {
      formatting.vertAlign = val;
      return;
    }
    return CAPTURE;
  }),
  em: readLastOccurrenceOnly((child, { formatting }) => {
    const val = narrowEnum(getAttribute(child, "w", "val"), EmphasisMarkSchema);
    if (val) {
      formatting.emphasisMark = val;
    }
    return keptUnless(Boolean(val));
  }),
  lang: readLastOccurrenceOnly((child, { formatting }) => keptUnless(readLanguage(child, formatting))),
  eastAsianLayout: CAPTURE,
  specVanish: CAPTURE,
  oMath: CAPTURE,
  rPrChange: CAPTURE
};
var RUN_PROPERTY_HANDLERS = {
  run: { ...RUN_PROPERTY_BASE_HANDLERS, ...OWNED_BY_A_SIBLING_RECORD.run },
  paragraphMark: {
    ...RUN_PROPERTY_BASE_HANDLERS,
    ...OWNED_BY_A_SIBLING_RECORD.paragraphMark
  },
  paragraphMarkOriginal: {
    ...RUN_PROPERTY_BASE_HANDLERS,
    ...OWNED_BY_A_SIBLING_RECORD.paragraphMarkOriginal
  },
  standalone: {
    ...RUN_PROPERTY_BASE_HANDLERS,
    ...OWNED_BY_A_SIBLING_RECORD.standalone
  }
};
function parseRunProperties(rPr, theme, owner) {
  if (!rPr) {
    return;
  }
  const formatting = {};
  const preserved = dispatchChildrenWithContext({
    element: rPr,
    container: "run-properties",
    handlers: RUN_PROPERTY_HANDLERS[owner],
    capturePosition: sequencePositions("run-properties", rPr),
    context: { formatting, theme, winner: lastOccurrences(rPr) }
  });
  if (preserved) {
    formatting.preserved = preserved;
  }
  if (owner !== RUN_PROPERTY_OWNERS.standalone && Object.keys(formatting).length === 0) {
    const children = getChildElements(rPr);
    if (children.length > 0 && children.every((child) => WORDPROCESSINGML_NAMESPACE_URIS.has(getNamespaceUri(child) ?? "") && Object.hasOwn(OWNED_BY_A_SIBLING_RECORD[owner], getLocalName(child.name)))) {
      return;
    }
  }
  return formatting;
}
function parseRunPropertyChanges(rPr, theme, currentFormatting) {
  if (!rPr) {
    return;
  }
  const changes = findChildren(rPr, "w", "rPrChange").map((changeElement) => {
    const previousRPr = findChild(changeElement, "w", "rPr");
    const change = {
      type: "runPropertyChange",
      info: parsePropertyChangeInfo(changeElement)
    };
    const boundaryJoins = parseBoundaryJoins(changeElement);
    if (boundaryJoins !== undefined)
      change.boundaryJoins = boundaryJoins;
    const previousFormatting = parseRunProperties(previousRPr, theme, RUN_PROPERTY_OWNERS.standalone);
    if (previousFormatting && (!omitsPreviousRunProperties(changeElement) || Object.keys(previousFormatting).length > 0)) {
      change.previousFormatting = previousFormatting;
    }
    if (currentFormatting) {
      change.currentFormatting = currentFormatting;
    }
    return change;
  });
  return changes.length > 0 ? changes : undefined;
}
var RAW_LINE_BREAK = /\r\n|[\r\n]/gu;
var RAW_TAB = "\t";
function parseTextContents(element) {
  const text = getTextContent(element).replace(RAW_LINE_BREAK, " ");
  if (!text.includes(RAW_TAB))
    return [{ type: "text", text }];
  const contents = [];
  for (const [index, piece] of text.split(RAW_TAB).entries()) {
    if (index > 0)
      contents.push(parseTabContent());
    if (piece !== "")
      contents.push({ type: "text", text: piece });
  }
  return contents;
}
function parseTabContent() {
  return { type: "tab" };
}
function parsePositionalTabContent(element) {
  const positional = {};
  const relativeTo = narrowEnum(getAttribute(element, "w", "relativeTo"), PositionalTabRelativeToSchema);
  const alignment = narrowEnum(getAttribute(element, "w", "alignment"), PositionalTabAlignmentSchema);
  const leader = narrowEnum(getAttribute(element, "w", "leader"), PositionalTabLeaderSchema);
  if (relativeTo !== undefined) {
    positional.relativeTo = relativeTo;
  }
  if (alignment !== undefined) {
    positional.alignment = alignment;
  }
  if (leader !== undefined) {
    positional.leader = leader;
  }
  return { type: "tab", positional };
}
function parseBreakContent(element) {
  const breakType = getAttribute(element, "w", "type");
  const clear = getAttribute(element, "w", "clear");
  const content = { type: "break" };
  if (breakType === "page" || breakType === "column" || breakType === "textWrapping") {
    content.breakType = breakType;
  }
  if (clear === "none" || clear === "left" || clear === "right" || clear === "all") {
    content.clear = clear;
  }
  return content;
}
function parseSymbolContent(element) {
  const font = getAttribute(element, "w", "font") ?? "";
  const char = getAttribute(element, "w", "char") ?? "";
  return {
    type: "symbol",
    font,
    char
  };
}
function parseFootnoteReference(element) {
  const id = parseNumericAttribute(element, "w", "id") ?? 0;
  const reference = {
    type: "footnoteRef",
    id
  };
  const customMarkFollows = parseOnOffAttribute(element, "w", "customMarkFollows");
  if (customMarkFollows !== undefined) {
    reference.customMarkFollows = customMarkFollows;
  }
  return reference;
}
function parseEndnoteReference(element) {
  const id = parseNumericAttribute(element, "w", "id") ?? 0;
  const reference = {
    type: "endnoteRef",
    id
  };
  const customMarkFollows = parseOnOffAttribute(element, "w", "customMarkFollows");
  if (customMarkFollows !== undefined) {
    reference.customMarkFollows = customMarkFollows;
  }
  return reference;
}
function parseFieldChar(element) {
  const fldCharType = getAttribute(element, "w", "fldCharType");
  let charType = "begin";
  if (fldCharType === "separate") {
    charType = "separate";
  } else if (fldCharType === "end") {
    charType = "end";
  }
  const content = {
    type: "fieldChar",
    charType,
    ...parseFieldState(element)
  };
  const numberingChange = findChild(element, "w", "numberingChange");
  if (numberingChange) {
    const original = getAttribute(numberingChange, "w", "original");
    if (original !== null) {
      content.originalValue = original;
    }
  }
  return content;
}
function parseInstrText(element) {
  const text = getTextContent(element);
  return {
    type: "instrText",
    text
  };
}
var preserveOnlyDrawing = (rawXml) => ({
  type: "drawing",
  image: {
    type: "image",
    size: { width: 0, height: 0 },
    wrap: { type: "inline" }
  },
  rawXml,
  rawXmlMode: DRAWING_RAW_XML_MODES.PRESERVE_ONLY
});
function parseDrawingContent(element, rels, media, previews) {
  const groupImage = parseGroupDrawing(element, previews, rels ?? undefined, media ?? undefined);
  if (groupImage) {
    return {
      type: "drawing",
      image: groupImage,
      rawXml: captureVerbatimXml(element),
      rawImageFingerprint: imageRawXmlFingerprint(groupImage),
      rawXmlMode: DRAWING_RAW_XML_MODES.PREVIEW_ONLY
    };
  }
  if (isGroupDrawing(element)) {
    return preserveOnlyDrawing(captureVerbatimXml(element));
  }
  const diagramImage = parseDiagramPreview(element, rels ?? undefined, media ?? undefined);
  if (diagramImage) {
    return {
      type: "drawing",
      image: diagramImage,
      rawXml: captureVerbatimXml(element),
      rawXmlMode: DRAWING_RAW_XML_MODES.PRESERVE_ONLY
    };
  }
  const chartImage = parseChartPreview(element, rels ?? undefined, media ?? undefined);
  if (chartImage) {
    return {
      type: "drawing",
      image: chartImage,
      rawXml: captureVerbatimXml(element),
      rawXmlMode: DRAWING_RAW_XML_MODES.PRESERVE_ONLY
    };
  }
  if (shouldPreserveRawShapeDrawing(element)) {
    return preserveOnlyDrawing(captureVerbatimXml(element));
  }
  const shape = parseShapeFromDrawing(element);
  if (shape) {
    return { type: "shape", shape };
  }
  const image = parseImage(element, rels ?? undefined, media ?? undefined);
  if (!image) {
    return null;
  }
  const rawXml = captureVerbatimXml(element);
  if (image.rId === undefined) {
    return {
      type: "drawing",
      image,
      rawXml,
      rawXmlMode: DRAWING_RAW_XML_MODES.PRESERVE_ONLY
    };
  }
  return {
    type: "drawing",
    image,
    rawXml,
    rawImageFingerprint: imageRawXmlFingerprint(image)
  };
}
function parseRunContents(runElement, rels, media, previews, rootXmlns = {}) {
  const contents = [];
  const children = getChildElements(runElement);
  for (const child of children) {
    const localName = getLocalName(child.name);
    switch (localName) {
      case "t":
        contents.push(...parseTextContents(child));
        break;
      case "tab":
        contents.push(parseTabContent());
        break;
      case "ptab":
        contents.push(parsePositionalTabContent(child));
        break;
      case "br":
        contents.push(parseBreakContent(child));
        break;
      case "sym":
        contents.push(parseSymbolContent(child));
        break;
      case "footnoteReference":
        contents.push(parseFootnoteReference(child));
        break;
      case "endnoteReference":
        contents.push(parseEndnoteReference(child));
        break;
      case "footnoteRef":
      case "endnoteRef":
        if (WORDPROCESSINGML_NAMESPACE_URIS.has(getNamespaceUri(child) ?? "") && !isMisplacedAutomaticNoteMark(child)) {
          contents.push({
            type: "noteMarker",
            kind: localName === "footnoteRef" ? "footnote" : "endnote"
          });
        } else {
          contents.push(preserveRunChild(child));
        }
        break;
      case "fldChar":
        contents.push(parseFieldChar(child));
        break;
      case "instrText":
        contents.push(parseInstrText(child));
        break;
      case "softHyphen": {
        const softHyphen = { type: "softHyphen" };
        contents.push(softHyphen);
        break;
      }
      case "noBreakHyphen": {
        const noBreakHyphen = { type: "noBreakHyphen" };
        contents.push(noBreakHyphen);
        break;
      }
      case "drawing": {
        const drawing = parseDrawingContent(child, rels, media, previews);
        if (drawing) {
          contents.push(drawing);
        }
        break;
      }
      case "pict": {
        const vmlDrawing = parseVmlImageContent(child, rels, media, previews, rootXmlns);
        if (vmlDrawing) {
          contents.push(vmlDrawing);
          break;
        }
        if (shouldPreserveRawVmlPict(child)) {
          contents.push(preserveOnlyDrawing(captureVerbatimXml(cloneWithXmlnsDeclarations(child, rootXmlns))));
        }
        break;
      }
      case "object": {
        const objectPreview = parseVmlImageContent(child, rels, media, previews, rootXmlns);
        contents.push(objectPreview ?? preserveRunChild(child));
        break;
      }
      case "rPr":
        break;
      case "commentReference":
        break;
      case "lastRenderedPageBreak":
        contents.push({ type: "renderedPageBreak" });
        break;
      case "cr": {
        const cr = { type: "break", sourceElement: "cr" };
        contents.push(cr);
        break;
      }
      case "AlternateContent": {
        const alternateChildren = getChildElements(child);
        const choiceEl = alternateChildren.find((el) => getLocalName(el.name) === "Choice");
        const fallbackEl = alternateChildren.find((el) => getLocalName(el.name) === "Fallback");
        const contentsBeforeAlternate = contents.length;
        const choiceTextBoxDrawing = choiceEl ? getChildElements(choiceEl).find((element) => getLocalName(element.name) === "drawing" && isTextBoxDrawing(element)) : undefined;
        const groupedChoiceDrawing = choiceEl ? getChildElements(choiceEl).find((element) => getLocalName(element.name) === "drawing" && isGroupDrawing(element)) : undefined;
        if (groupedChoiceDrawing) {
          const groupedDrawing = parseDrawingContent(groupedChoiceDrawing, rels, media, previews);
          if (groupedDrawing?.type === "drawing" && groupedDrawing.rawXmlMode === DRAWING_RAW_XML_MODES.PREVIEW_ONLY && groupedDrawing.image.src) {
            contents.push({
              ...groupedDrawing,
              rawXml: captureVerbatimXml(child)
            });
            break;
          }
        }
        const fallbackDrawing = fallbackEl && !choiceTextBoxDrawing ? getChildElements(fallbackEl).find((el) => getLocalName(el.name) === "drawing") : undefined;
        const fallbackImage = fallbackDrawing ? parseImage(fallbackDrawing, rels ?? undefined, media ?? undefined) : null;
        if (fallbackImage?.src && choiceEl) {
          const choiceDrawing = getChildElements(choiceEl).find((el) => getLocalName(el.name) === "drawing");
          const choiceImage = choiceDrawing ? parseImage(choiceDrawing, rels ?? undefined, media ?? undefined) : null;
          if (choiceImage)
            fallbackImage.size = choiceImage.size;
          contents.push({
            type: "drawing",
            image: fallbackImage,
            rawXml: captureVerbatimXml(child),
            rawXmlMode: DRAWING_RAW_XML_MODES.PRESERVE_ONLY
          });
          break;
        }
        const fallbackPict = fallbackEl ? getChildElements(fallbackEl).find((el) => getLocalName(el.name) === "pict") : undefined;
        const fallbackVml = fallbackPict && !choiceTextBoxDrawing ? parseVmlImageContent(fallbackPict, rels, media, previews, rootXmlns) : null;
        if (fallbackVml?.image.src) {
          fallbackVml.rawXml = captureVerbatimXml(cloneWithXmlnsDeclarations(child, rootXmlns));
          contents.push(fallbackVml);
          break;
        }
        const targetEl = selectAlternateContentBranch(child);
        if (targetEl) {
          for (const innerChild of getChildElements(targetEl)) {
            const innerName = getLocalName(innerChild.name);
            if (innerName === "drawing") {
              const innerDrawing = parseDrawingContent(innerChild, rels, media, previews);
              if (innerDrawing) {
                if (innerDrawing.type === "drawing" && (innerDrawing.rawXml !== undefined || !innerDrawing.image.src)) {
                  innerDrawing.rawXml = captureVerbatimXml(child);
                }
                if (innerDrawing.type === "shape") {
                  const alternateContent = captureShapeAlternateContent({
                    shape: innerDrawing.shape,
                    alternateContent: child,
                    branch: targetEl,
                    drawing: innerChild
                  });
                  if (alternateContent) {
                    innerDrawing.alternateContent = alternateContent;
                  }
                }
                contents.push(innerDrawing);
              }
            } else if (innerName === "pict") {
              const innerVml = parseVmlImageContent(innerChild, rels, media, previews, rootXmlns);
              if (innerVml) {
                innerVml.rawXml = captureVerbatimXml(cloneWithXmlnsDeclarations(child, rootXmlns));
                contents.push(innerVml);
              }
            } else {
              contents.push(...parseRunContents({ ...targetEl, elements: [innerChild] }, rels, media, previews, rootXmlns));
            }
          }
        }
        const hasTextBoxBranch = [choiceEl, fallbackEl].some((branch) => getChildElements(branch).some((element) => getLocalName(element.name) === "drawing" && isTextBoxDrawing(element)));
        if (contents.length === contentsBeforeAlternate && !hasTextBoxBranch) {
          contents.push(preserveOnlyDrawing(captureVerbatimXml(cloneWithXmlnsDeclarations(child, rootXmlns))));
        }
        break;
      }
      default:
        contents.push(preserveRunChild(child));
        break;
    }
  }
  return contents;
}
function parseRun(node, _styles, theme, rels = null, media = null, rootXmlns = {}, previews = standalonePreviewLedger()) {
  const run = {
    type: "run",
    content: []
  };
  const rPr = findChild(node, "w", "rPr");
  if (rPr) {
    const formattingResult = parseRunProperties(rPr, theme, RUN_PROPERTY_OWNERS.run) ?? (retainsEmptyRunProperties(node) ? {} : undefined);
    if (formattingResult) {
      run.formatting = formattingResult;
    }
    const propertyChangesResult = parseRunPropertyChanges(rPr, theme, run.formatting);
    if (propertyChangesResult) {
      run.propertyChanges = propertyChangesResult;
    }
  }
  run.content = parseRunContents(node, rels, media, previews, mergeXmlnsDeclarations(rootXmlns, node));
  const remainder = attributeRemainder({
    element: node,
    modelled: NO_MODELLED_ATTRIBUTES
  })?.filter((attribute) => !isEmptyRunPropertiesAttribute(attribute));
  if (remainder?.length) {
    run.preservedAttributes = remainder;
  }
  return run;
}
function getRunText(run) {
  let text = "";
  for (const content of run.content) {
    if (content.type === "text") {
      text += content.text;
    } else if (content.type === "tab") {
      text += "\t";
    } else if (content.type === "break") {
      if (content.breakType === "page") {
        text += "\f";
      } else {
        text += `
`;
      }
    } else if (content.type === "softHyphen") {
      text += "­";
    } else if (content.type === "noBreakHyphen") {
      text += "‑";
    }
  }
  return text;
}
function hasContent(run) {
  return run.content.length > 0;
}
function hasImage(run) {
  return run.content.some((c) => c.type === "drawing");
}
function getImages(run) {
  return run.content.filter((c) => c.type === "drawing").map((c) => c.image);
}
function hasFieldChar(run) {
  return run.content.some((c) => c.type === "fieldChar");
}
function getFieldCharType(run) {
  const fieldChar = run.content.find((c) => c.type === "fieldChar");
  return fieldChar?.charType ?? null;
}
export {
  RUN_PROPERTY_OWNERS,
  getFieldCharType,
  getImages,
  getRunText,
  hasContent,
  hasFieldChar,
  hasImage,
  isBaselineVertAlign,
  parseRun,
  parseRunProperties
};
