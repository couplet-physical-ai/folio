// src/prosemirror/selectionState.ts
import { FONT_THEME_VALUES } from "../types/documentEnumValues.js";
import {
  expectFontFamilyMarkAttrs,
  expectFontSizeMarkAttrs,
  expectHighlightMarkAttrs,
  expectParagraphAttrs,
  expectStrikeMarkAttrs,
  expectTextColorMarkAttrs,
  expectUnderlineMarkAttrs
} from "./attrs/index.js";
import { resolveListState } from "./listState.js";
import {
  effectiveParagraphNumbering,
  paragraphNumberingSourcesFromBoundary
} from "./numberingAttr.js";
import { directionIsRtl } from "./paragraphDirection.js";
import { getDocumentNumbering } from "./plugins/documentNumbering.js";
import { collectMarksInRange } from "./selectionMarks.js";
var isFontTheme = (value) => value !== undefined && FONT_THEME_VALUES.some((theme) => theme === value);
function extractSelectionSnapshot(state) {
  const { selection, doc } = state;
  const { from, to, empty } = selection;
  const $from = doc.resolve(from);
  const { startParagraphIndex, endParagraphIndex } = paragraphIndexes(doc, from, to);
  const paragraph = $from.parent;
  const paragraphAttrs = paragraph.type.name === "paragraph" ? expectParagraphAttrs(paragraph) : null;
  const marks = selectionMarks(state);
  let textFormatting = extractTextFormatting(marks);
  const isEmptyParagraph = paragraph.type.name === "paragraph" && paragraph.textContent.length === 0;
  if (isEmptyParagraph && marks.length === 0 && paragraphAttrs?.defaultTextFormatting) {
    textFormatting = { ...paragraphAttrs.defaultTextFormatting };
  }
  const paragraphFormatting = {};
  let styleId = null;
  if (paragraphAttrs) {
    if (paragraphAttrs.alignment !== undefined) {
      paragraphFormatting.alignment = paragraphAttrs.alignment;
    }
    if (paragraphAttrs.lineSpacing !== undefined) {
      paragraphFormatting.lineSpacing = paragraphAttrs.lineSpacing;
      if (paragraphAttrs.lineSpacingRule !== undefined) {
        paragraphFormatting.lineSpacingRule = paragraphAttrs.lineSpacingRule;
      }
    }
    if (paragraphAttrs.snapToGrid !== undefined) {
      paragraphFormatting.snapToGrid = paragraphAttrs.snapToGrid;
    }
    if (paragraphAttrs.numPr !== undefined) {
      paragraphFormatting.numPr = paragraphAttrs.numPr;
    }
    if (paragraphAttrs.indentLeft !== undefined) {
      paragraphFormatting.indentLeft = paragraphAttrs.indentLeft;
    }
    if (paragraphAttrs.indentRight !== undefined) {
      paragraphFormatting.indentRight = paragraphAttrs.indentRight;
    }
    if (paragraphAttrs.indentFirstLine !== undefined) {
      paragraphFormatting.indentFirstLine = paragraphAttrs.indentFirstLine;
    }
    if (paragraphAttrs.hangingIndent !== undefined) {
      paragraphFormatting.hangingIndent = paragraphAttrs.hangingIndent;
    }
    if (paragraphAttrs.tabs !== undefined) {
      paragraphFormatting.tabs = paragraphAttrs.tabs;
    }
    if (directionIsRtl(paragraphAttrs.direction)) {
      paragraphFormatting.bidi = true;
    }
    if (paragraphAttrs.styleId !== undefined) {
      styleId = paragraphAttrs.styleId;
    }
  }
  return {
    hasSelection: !empty,
    isMultiParagraph: startParagraphIndex !== endParagraphIndex,
    textFormatting,
    paragraphFormatting,
    styleId,
    startParagraphIndex,
    endParagraphIndex,
    listState: resolveListState(getDocumentNumbering(state), effectiveParagraphNumbering(paragraphNumberingSourcesFromBoundary({
      numPr: paragraphAttrs?.numPr,
      numPrFromStyle: paragraphAttrs?.numPrFromStyle
    })))
  };
}
function extractSelectionState(state) {
  return extractSelectionSnapshot(state);
}
function paragraphIndexes(doc, from, to) {
  let startParagraphIndex = 0;
  let endParagraphIndex = 0;
  doc.forEach((_node, offset, index) => {
    if (offset <= from) {
      startParagraphIndex = index;
    }
    if (offset <= to) {
      endParagraphIndex = index;
    }
  });
  return { startParagraphIndex, endParagraphIndex };
}
function selectionMarks(state) {
  const { selection, doc } = state;
  const { from, to, empty } = selection;
  return empty ? state.storedMarks || selection.$from.marks() : collectMarksInRange({ doc, from, to });
}
function extractTextFormatting(marks) {
  const formatting = {};
  for (const mark of marks) {
    switch (mark.type.name) {
      case "bold":
        formatting.bold = true;
        break;
      case "italic":
        formatting.italic = true;
        break;
      case "underline": {
        const attrs = expectUnderlineMarkAttrs(mark);
        if (attrs.style !== "none") {
          formatting.underline = {
            style: attrs.style ?? "single",
            ...attrs.color !== undefined ? { color: attrs.color } : {}
          };
        }
        break;
      }
      case "strike": {
        const attrs = expectStrikeMarkAttrs(mark);
        if (attrs.double) {
          formatting.doubleStrike = true;
        } else {
          formatting.strike = true;
        }
        break;
      }
      case "textColor": {
        const attrs = expectTextColorMarkAttrs(mark);
        formatting.color = {
          ...attrs.rgb !== undefined ? { rgb: attrs.rgb } : {},
          ...attrs.themeColor !== undefined ? { themeColor: attrs.themeColor } : {},
          ...attrs.themeTint !== undefined ? { themeTint: attrs.themeTint } : {},
          ...attrs.themeShade !== undefined ? { themeShade: attrs.themeShade } : {}
        };
        break;
      }
      case "highlight":
        formatting.highlight = expectHighlightMarkAttrs(mark).color;
        break;
      case "fontSize":
        formatting.fontSize = expectFontSizeMarkAttrs(mark).size;
        break;
      case "fontFamily": {
        const attrs = expectFontFamilyMarkAttrs(mark);
        formatting.fontFamily = {
          ...attrs.ascii !== undefined ? { ascii: attrs.ascii } : {},
          ...attrs.hAnsi !== undefined ? { hAnsi: attrs.hAnsi } : {},
          ...attrs.eastAsia !== undefined ? { eastAsia: attrs.eastAsia } : {},
          ...attrs.cs !== undefined ? { cs: attrs.cs } : {},
          ...attrs.hint !== undefined ? { hint: attrs.hint } : {},
          ...isFontTheme(attrs.asciiTheme) ? { asciiTheme: attrs.asciiTheme } : {},
          ...attrs.hAnsiTheme !== undefined ? { hAnsiTheme: attrs.hAnsiTheme } : {},
          ...attrs.eastAsiaTheme !== undefined ? { eastAsiaTheme: attrs.eastAsiaTheme } : {},
          ...attrs.csTheme !== undefined ? { csTheme: attrs.csTheme } : {}
        };
        break;
      }
      case "superscript":
        formatting.vertAlign = "superscript";
        break;
      case "subscript":
        formatting.vertAlign = "subscript";
        break;
      default:
        break;
    }
  }
  return formatting;
}
export {
  extractSelectionSnapshot,
  extractSelectionState
};
