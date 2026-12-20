// src/docx/styleParser.ts
import { writableCopy } from "../types/documentModel.js";
import {
  mergeParagraphFormatting,
  paragraphIndentGroups
} from "../utils/paragraphFormattingMerge.js";
import { mergeStyleTextFormatting } from "../utils/textFormattingMerge.js";
import { parseBorderSpec } from "./borderParser.js";
import { resolveDefaultParagraphStyle } from "./defaultParagraphStyle.js";
import { paragraphNumberingReferenceId } from "./numberingReference.js";
import { parseParagraphProperties } from "./paragraphProperties.js";
import {
  ConditionalStyleTypeSchema,
  narrowEnum,
  StyleTypeSchema,
  TableAlignmentSchema,
  TableRowHeightRuleSchema,
  TableWidthTypeSchema,
  TextDirectionSchema
} from "./parserEnums.js";
import { parseRunProperties, RUN_PROPERTY_OWNERS } from "./runParser.js";
import { parseShading } from "./shadingParser.js";
import { findChildAnySpelling } from "./strictNames.js";
import { parseTableLook } from "./tableParser.js";
import {
  findChild,
  findChildren,
  getAttribute,
  getLocalName,
  parseBooleanElement,
  parseNumericAttribute,
  parseOnOffValue,
  parseTableMeasurementValue,
  parseXmlDocument
} from "./xmlParser.js";
function parseTableMeasurement(element) {
  if (!element) {
    return;
  }
  const rawType = getAttribute(element, "w", "type");
  const type = rawType === null ? "dxa" : narrowEnum(rawType, TableWidthTypeSchema);
  const w = type ? parseTableMeasurementValue(element, type) : undefined;
  if (w !== undefined && type) {
    return { value: w, type };
  }
  return;
}
function parseTableBorders(tblBorders) {
  if (!tblBorders) {
    return;
  }
  const borders = {};
  const top = parseBorderSpec(findChild(tblBorders, "w", "top"));
  if (top) {
    borders.top = top;
  }
  const bottom = parseBorderSpec(findChild(tblBorders, "w", "bottom"));
  if (bottom) {
    borders.bottom = bottom;
  }
  const left = parseBorderSpec(findChildAnySpelling(tblBorders, "CT_Border left"));
  if (left) {
    borders.left = left;
  }
  const right = parseBorderSpec(findChildAnySpelling(tblBorders, "CT_Border right"));
  if (right) {
    borders.right = right;
  }
  const insideH = parseBorderSpec(findChild(tblBorders, "w", "insideH"));
  if (insideH) {
    borders.insideH = insideH;
  }
  const insideV = parseBorderSpec(findChild(tblBorders, "w", "insideV"));
  if (insideV) {
    borders.insideV = insideV;
  }
  return Object.keys(borders).length > 0 ? borders : undefined;
}
function parseTableCellBorders(tcBorders) {
  if (!tcBorders) {
    return;
  }
  const borders = { ...parseTableBorders(tcBorders) };
  const topLeftToBottomRight = parseBorderSpec(findChild(tcBorders, "w", "tl2br"));
  if (topLeftToBottomRight) {
    borders.topLeftToBottomRight = topLeftToBottomRight;
  }
  const topRightToBottomLeft = parseBorderSpec(findChild(tcBorders, "w", "tr2bl"));
  if (topRightToBottomLeft) {
    borders.topRightToBottomLeft = topRightToBottomLeft;
  }
  return Object.keys(borders).length > 0 ? borders : undefined;
}
function parseCellMargins(tblCellMar) {
  if (!tblCellMar) {
    return;
  }
  const margins = {};
  const top = parseTableMeasurement(findChild(tblCellMar, "w", "top"));
  if (top) {
    margins.top = top;
  }
  const bottom = parseTableMeasurement(findChild(tblCellMar, "w", "bottom"));
  if (bottom) {
    margins.bottom = bottom;
  }
  const left = parseTableMeasurement(findChildAnySpelling(tblCellMar, "CT_TblWidth left"));
  if (left) {
    margins.left = left;
  }
  const right = parseTableMeasurement(findChildAnySpelling(tblCellMar, "CT_TblWidth right"));
  if (right) {
    margins.right = right;
  }
  return Object.keys(margins).length > 0 ? margins : undefined;
}
function parseTableProperties(tblPr, _theme) {
  if (!tblPr) {
    return;
  }
  const formatting = {};
  const tblW = findChild(tblPr, "w", "tblW");
  if (tblW) {
    const widthResult = parseTableMeasurement(tblW);
    if (widthResult) {
      formatting.width = widthResult;
    }
  }
  const justification = narrowEnum(getAttribute(findChild(tblPr, "w", "jc"), "w", "val"), TableAlignmentSchema);
  if (justification) {
    formatting.justification = justification;
  }
  const tblCellSpacing = findChild(tblPr, "w", "tblCellSpacing");
  if (tblCellSpacing) {
    const cellSpacingResult = parseTableMeasurement(tblCellSpacing);
    if (cellSpacingResult) {
      formatting.cellSpacing = cellSpacingResult;
    }
  }
  const tblInd = findChild(tblPr, "w", "tblInd");
  if (tblInd) {
    const indentResult = parseTableMeasurement(tblInd);
    if (indentResult) {
      formatting.indent = indentResult;
    }
  }
  const tblBorders = findChild(tblPr, "w", "tblBorders");
  if (tblBorders) {
    const bordersResult = parseTableBorders(tblBorders);
    if (bordersResult) {
      formatting.borders = bordersResult;
    }
  }
  const tblCellMar = findChild(tblPr, "w", "tblCellMar");
  if (tblCellMar) {
    const marginsResult = parseCellMargins(tblCellMar);
    if (marginsResult) {
      formatting.cellMargins = marginsResult;
    }
  }
  const tblLayout = findChild(tblPr, "w", "tblLayout");
  if (tblLayout) {
    const val = getAttribute(tblLayout, "w", "type");
    if (val === "fixed" || val === "autofit") {
      formatting.layout = val;
    }
  }
  const tblStyle = findChild(tblPr, "w", "tblStyle");
  if (tblStyle) {
    const val = getAttribute(tblStyle, "w", "val");
    if (val) {
      formatting.styleId = val;
    }
  }
  const tblLook = findChild(tblPr, "w", "tblLook");
  if (tblLook) {
    const lookResult = parseTableLook(tblLook);
    if (lookResult) {
      formatting.look = lookResult;
    }
  }
  const shd = findChild(tblPr, "w", "shd");
  if (shd) {
    const shadingResult = parseShading(shd);
    if (shadingResult) {
      formatting.shading = shadingResult;
    }
  }
  const bidiVisual = findChild(tblPr, "w", "bidiVisual");
  if (bidiVisual) {
    formatting.bidi = parseBooleanElement(bidiVisual);
  }
  return Object.keys(formatting).length > 0 ? formatting : undefined;
}
function parseTableRowProperties(trPr) {
  if (!trPr) {
    return;
  }
  const formatting = {};
  const trHeight = findChild(trPr, "w", "trHeight");
  if (trHeight) {
    const heightResult = parseTableMeasurement(trHeight);
    if (heightResult) {
      formatting.height = heightResult;
    }
    const hRule = narrowEnum(getAttribute(trHeight, "w", "hRule"), TableRowHeightRuleSchema);
    if (hRule) {
      formatting.heightRule = hRule;
    }
  }
  const tblHeader = findChild(trPr, "w", "tblHeader");
  if (tblHeader) {
    formatting.header = parseBooleanElement(tblHeader);
  }
  const cantSplit = findChild(trPr, "w", "cantSplit");
  if (cantSplit) {
    formatting.cantSplit = parseBooleanElement(cantSplit);
  }
  const justification = narrowEnum(getAttribute(findChild(trPr, "w", "jc"), "w", "val"), TableAlignmentSchema);
  if (justification) {
    formatting.justification = justification;
  }
  const hidden = findChild(trPr, "w", "hidden");
  if (hidden) {
    formatting.hidden = parseBooleanElement(hidden);
  }
  return Object.keys(formatting).length > 0 ? formatting : undefined;
}
function parseTableCellProperties(tcPr, _theme) {
  if (!tcPr) {
    return;
  }
  const formatting = {};
  const tcW = findChild(tcPr, "w", "tcW");
  if (tcW) {
    const widthResult = parseTableMeasurement(tcW);
    if (widthResult) {
      formatting.width = widthResult;
    }
  }
  const tcBorders = findChild(tcPr, "w", "tcBorders");
  if (tcBorders) {
    const bordersResult = parseTableCellBorders(tcBorders);
    if (bordersResult) {
      formatting.borders = bordersResult;
    }
  }
  const tcMar = findChild(tcPr, "w", "tcMar");
  if (tcMar) {
    const marginsResult = parseCellMargins(tcMar);
    if (marginsResult) {
      formatting.margins = marginsResult;
    }
  }
  const shd = findChild(tcPr, "w", "shd");
  if (shd) {
    const shadingResult = parseShading(shd);
    if (shadingResult) {
      formatting.shading = shadingResult;
    }
  }
  const vAlign = findChild(tcPr, "w", "vAlign");
  if (vAlign) {
    const val = getAttribute(vAlign, "w", "val");
    if (val === "top" || val === "center" || val === "bottom") {
      formatting.verticalAlign = val;
    }
  }
  const textDirection = findChild(tcPr, "w", "textDirection");
  if (textDirection) {
    const val = narrowEnum(getAttribute(textDirection, "w", "val"), TextDirectionSchema);
    if (val) {
      formatting.textDirection = val;
    }
  }
  const gridSpan = findChild(tcPr, "w", "gridSpan");
  if (gridSpan) {
    const val = parseNumericAttribute(gridSpan, "w", "val");
    if (val !== undefined) {
      formatting.gridSpan = val;
    }
  }
  const vMerge = findChild(tcPr, "w", "vMerge");
  if (vMerge) {
    const val = getAttribute(vMerge, "w", "val");
    formatting.vMerge = val === "restart" ? "restart" : "continue";
  }
  const tcFitText = findChild(tcPr, "w", "tcFitText");
  if (tcFitText) {
    formatting.fitText = parseBooleanElement(tcFitText);
  }
  const noWrap = findChild(tcPr, "w", "noWrap");
  if (noWrap) {
    formatting.noWrap = parseBooleanElement(noWrap);
  }
  const hideMark = findChild(tcPr, "w", "hideMark");
  if (hideMark) {
    formatting.hideMark = parseBooleanElement(hideMark);
  }
  return Object.keys(formatting).length > 0 ? formatting : undefined;
}
function collectStyleChildren(styleEl) {
  const children = { tblStylePrs: [] };
  for (const child of styleEl.elements ?? []) {
    if (child.type !== "element") {
      continue;
    }
    switch (getLocalName(child.name || "")) {
      case "basedOn":
        children.basedOn ??= child;
        break;
      case "hidden":
        children.hidden ??= child;
        break;
      case "link":
        children.link ??= child;
        break;
      case "name":
        children.name ??= child;
        break;
      case "next":
        children.next ??= child;
        break;
      case "personal":
        children.personal ??= child;
        break;
      case "pPr":
        children.pPr ??= child;
        break;
      case "qFormat":
        children.qFormat ??= child;
        break;
      case "rPr":
        children.rPr ??= child;
        break;
      case "semiHidden":
        children.semiHidden ??= child;
        break;
      case "tblPr":
        children.tblPr ??= child;
        break;
      case "tblStylePr":
        children.tblStylePrs.push(child);
        break;
      case "tcPr":
        children.tcPr ??= child;
        break;
      case "trPr":
        children.trPr ??= child;
        break;
      case "uiPriority":
        children.uiPriority ??= child;
        break;
      case "unhideWhenUsed":
        children.unhideWhenUsed ??= child;
        break;
    }
  }
  return children;
}
function parseStyle(styleEl, theme) {
  const rawType = getAttribute(styleEl, "w", "type");
  const style = {
    styleId: getAttribute(styleEl, "w", "styleId") ?? "",
    type: narrowEnum(rawType, StyleTypeSchema) ?? "paragraph"
  };
  const defaultAttr = getAttribute(styleEl, "w", "default");
  if (defaultAttr) {
    style.default = parseOnOffValue(defaultAttr) ?? false;
  }
  const children = collectStyleChildren(styleEl);
  const nameEl = children.name;
  if (nameEl) {
    const nameVal = getAttribute(nameEl, "w", "val");
    if (nameVal) {
      style.name = nameVal;
    }
  }
  const basedOn = children.basedOn;
  if (basedOn) {
    const basedOnVal = getAttribute(basedOn, "w", "val");
    if (basedOnVal) {
      style.basedOn = basedOnVal;
    }
  }
  const next = children.next;
  if (next) {
    const nextVal = getAttribute(next, "w", "val");
    if (nextVal) {
      style.next = nextVal;
    }
  }
  const link = children.link;
  if (link) {
    const linkVal = getAttribute(link, "w", "val");
    if (linkVal) {
      style.link = linkVal;
    }
  }
  const uiPriority = children.uiPriority;
  if (uiPriority) {
    const val = parseNumericAttribute(uiPriority, "w", "val");
    if (val !== undefined) {
      style.uiPriority = val;
    }
  }
  const hidden = children.hidden;
  if (hidden) {
    style.hidden = parseBooleanElement(hidden);
  }
  const semiHidden = children.semiHidden;
  if (semiHidden) {
    style.semiHidden = parseBooleanElement(semiHidden);
  }
  const unhideWhenUsed = children.unhideWhenUsed;
  if (unhideWhenUsed) {
    style.unhideWhenUsed = parseBooleanElement(unhideWhenUsed);
  }
  const qFormat = children.qFormat;
  if (qFormat) {
    style.qFormat = parseBooleanElement(qFormat);
  }
  const personal = children.personal;
  if (personal) {
    style.personal = parseBooleanElement(personal);
  }
  const pPr = children.pPr;
  if (pPr) {
    const pPrResult = parseParagraphProperties(pPr, theme);
    if (pPrResult) {
      if (style.type === "paragraph" && pPrResult.numPr?.kind === "reference") {
        pPrResult.numberingStyleIndentOverrides = paragraphIndentGroups(pPrResult);
      }
      style.pPr = pPrResult;
    }
  }
  const rPr = children.rPr;
  if (rPr) {
    const rPrResult = parseRunProperties(rPr, theme, RUN_PROPERTY_OWNERS.standalone);
    if (rPrResult) {
      style.rPr = rPrResult;
    }
  }
  const tblPr = children.tblPr;
  if (tblPr) {
    const tblPrResult = parseTableProperties(tblPr, theme);
    if (tblPrResult) {
      style.tblPr = tblPrResult;
    }
  }
  const trPr = children.trPr;
  if (trPr) {
    const trPrResult = parseTableRowProperties(trPr);
    if (trPrResult) {
      style.trPr = trPrResult;
    }
  }
  const tcPr = children.tcPr;
  if (tcPr) {
    const tcPrResult = parseTableCellProperties(tcPr, theme);
    if (tcPrResult) {
      style.tcPr = tcPrResult;
    }
  }
  const tblStylePrs = children.tblStylePrs;
  if (tblStylePrs.length > 0) {
    style.tblStylePr = [];
    for (const tblStylePr of tblStylePrs) {
      const conditionalType = narrowEnum(getAttribute(tblStylePr, "w", "type"), ConditionalStyleTypeSchema);
      if (conditionalType) {
        const conditionalStyle = {
          type: conditionalType
        };
        const condPPr = findChild(tblStylePr, "w", "pPr");
        if (condPPr) {
          const condPPrResult = parseParagraphProperties(condPPr, theme);
          if (condPPrResult) {
            conditionalStyle.pPr = condPPrResult;
          }
        }
        const condRPr = findChild(tblStylePr, "w", "rPr");
        if (condRPr) {
          const condRPrResult = parseRunProperties(condRPr, theme, RUN_PROPERTY_OWNERS.standalone);
          if (condRPrResult) {
            conditionalStyle.rPr = condRPrResult;
          }
        }
        const condTblPr = findChild(tblStylePr, "w", "tblPr");
        if (condTblPr) {
          const condTblPrResult = parseTableProperties(condTblPr, theme);
          if (condTblPrResult) {
            conditionalStyle.tblPr = condTblPrResult;
          }
        }
        const condTrPr = findChild(tblStylePr, "w", "trPr");
        if (condTrPr) {
          const condTrPrResult = parseTableRowProperties(condTrPr);
          if (condTrPrResult) {
            conditionalStyle.trPr = condTrPrResult;
          }
        }
        const condTcPr = findChild(tblStylePr, "w", "tcPr");
        if (condTcPr) {
          const condTcPrResult = parseTableCellProperties(condTcPr, theme);
          if (condTcPrResult) {
            conditionalStyle.tcPr = condTcPrResult;
          }
        }
        style.tblStylePr.push(conditionalStyle);
      }
    }
  }
  return style;
}
function parseDocDefaults(docDefaults, theme) {
  if (!docDefaults) {
    return;
  }
  const result = {};
  const rPrDefault = findChild(docDefaults, "w", "rPrDefault");
  if (rPrDefault) {
    const rPr = findChild(rPrDefault, "w", "rPr");
    if (rPr) {
      const rPrResult = parseRunProperties(rPr, theme, RUN_PROPERTY_OWNERS.standalone);
      if (rPrResult) {
        result.rPr = rPrResult;
      }
    }
  }
  const pPrDefault = findChild(docDefaults, "w", "pPrDefault");
  if (pPrDefault) {
    const pPr = findChild(pPrDefault, "w", "pPr");
    if (pPr) {
      const pPrResult = parseParagraphProperties(pPr, theme);
      if (pPrResult) {
        result.pPr = pPrResult;
      }
    }
  }
  return result;
}
function baseUnderNumberingRemoval(base, style) {
  if (base === undefined || style?.numPr?.kind !== "none" || paragraphNumberingReferenceId(base.numPr) === undefined) {
    return base;
  }
  const {
    indentLeft: _indentLeft,
    indentFirstLine: _indentFirstLine,
    hangingIndent: _hangingIndent,
    ...kept
  } = base;
  return kept;
}
function resolveStyleInheritance(style, styleMap, visited = new Set) {
  if (visited.has(style.styleId)) {
    return style;
  }
  visited.add(style.styleId);
  if (!style.basedOn) {
    return style;
  }
  const parentStyle = styleMap.get(style.basedOn);
  if (!parentStyle) {
    return style;
  }
  const resolvedParent = resolveStyleInheritance(parentStyle, styleMap, visited);
  const resolved = { ...style };
  const mergedPPr = mergeParagraphFormatting(baseUnderNumberingRemoval(resolvedParent.pPr, style.pPr), style.pPr);
  if (mergedPPr) {
    const formatting = writableCopy(mergedPPr);
    const inheritedOverrides = resolvedParent.pPr?.numberingStyleIndentOverrides;
    if (formatting.numPr?.kind !== "reference") {
      delete formatting.numberingStyleIndentOverrides;
    } else if (inheritedOverrides && !style.pPr?.numberingStyleIndentOverrides) {
      const own = paragraphIndentGroups(style.pPr);
      formatting.numberingStyleIndentOverrides = {
        left: inheritedOverrides.left || own.left,
        firstLine: inheritedOverrides.firstLine || own.firstLine
      };
    }
    resolved.pPr = formatting;
  }
  const mergedRPr = mergeStyleTextFormatting(resolvedParent.rPr, style.rPr);
  if (mergedRPr) {
    resolved.rPr = writableCopy(mergedRPr);
  }
  if (style.type === "table") {
    const tblPr = mergeTableFormatting(resolvedParent.tblPr, style.tblPr);
    if (tblPr) {
      resolved.tblPr = tblPr;
    }
    const trPr = mergeTableRowFormatting(resolvedParent.trPr, style.trPr);
    if (trPr) {
      resolved.trPr = trPr;
    }
    const tcPr = mergeTableCellFormatting(resolvedParent.tcPr, style.tcPr);
    if (tcPr) {
      resolved.tcPr = tcPr;
    }
    const tblStylePr = mergeTableStyleConditionals(resolvedParent.tblStylePr, style.tblStylePr);
    if (tblStylePr) {
      resolved.tblStylePr = tblStylePr;
    }
  }
  return resolved;
}
function mergeTableFormatting(parent, child) {
  if (!parent && !child) {
    return;
  }
  const tblPr = { ...parent, ...child };
  const borders = mergeSides(parent?.borders, child?.borders);
  if (borders) {
    tblPr.borders = borders;
  }
  const cellMargins = mergeSides(parent?.cellMargins, child?.cellMargins);
  if (cellMargins) {
    tblPr.cellMargins = cellMargins;
  }
  return tblPr;
}
function mergeTableRowFormatting(parent, child) {
  if (!parent && !child) {
    return;
  }
  return { ...parent, ...child };
}
function mergeTableCellFormatting(parent, child) {
  if (!parent && !child) {
    return;
  }
  const tcPr = { ...parent, ...child };
  const borders = mergeSides(parent?.borders, child?.borders);
  if (borders) {
    tcPr.borders = borders;
  }
  const margins = mergeSides(parent?.margins, child?.margins);
  if (margins) {
    tcPr.margins = margins;
  }
  return tcPr;
}
function mergeConditionalTableStyle(parent, child) {
  const merged = { type: child.type };
  const mergedPPr = mergeParagraphFormatting(parent.pPr, child.pPr);
  if (mergedPPr) {
    merged.pPr = writableCopy(mergedPPr);
  }
  const mergedRPr = mergeStyleTextFormatting(parent.rPr, child.rPr);
  if (mergedRPr) {
    merged.rPr = writableCopy(mergedRPr);
  }
  const mergedTblPr = mergeTableFormatting(parent.tblPr, child.tblPr);
  if (mergedTblPr) {
    merged.tblPr = mergedTblPr;
  }
  const mergedTrPr = mergeTableRowFormatting(parent.trPr, child.trPr);
  if (mergedTrPr) {
    merged.trPr = mergedTrPr;
  }
  const mergedTcPr = mergeTableCellFormatting(parent.tcPr, child.tcPr);
  if (mergedTcPr) {
    merged.tcPr = mergedTcPr;
  }
  return merged;
}
function mergeTableStyleConditionals(parent, child) {
  if (!parent?.length && !child?.length) {
    return;
  }
  const byType = new Map;
  for (const entry of parent ?? []) {
    byType.set(entry.type, writableCopy(entry));
  }
  for (const entry of child ?? []) {
    const inherited = byType.get(entry.type);
    byType.set(entry.type, inherited ? mergeConditionalTableStyle(inherited, entry) : writableCopy(entry));
  }
  return Array.from(byType.values());
}
function mergeSides(parent, child) {
  if (!parent || !child) {
    return child ?? parent;
  }
  return { ...parent, ...child };
}
function parseStyles(stylesXml, theme) {
  const doc = parseXmlDocument(stylesXml);
  if (!doc) {
    return new Map;
  }
  return parseStylesFromDocument(doc, theme);
}
function parseStylesFromDocument(doc, theme) {
  const styleMap = new Map;
  try {
    const styleElements = findChildren(doc, "w", "style");
    for (const styleEl of styleElements) {
      const style = parseStyle(styleEl, theme);
      if (style.styleId) {
        styleMap.set(style.styleId, style);
      }
    }
    const authoredStyles = new Map(styleMap);
    for (const [styleId, style] of authoredStyles) {
      styleMap.set(styleId, resolveStyleInheritance(style, authoredStyles));
    }
  } catch {}
  return styleMap;
}
function parseStyleDefinitions(stylesXml, theme, resolvedStyles) {
  const doc = parseXmlDocument(stylesXml);
  if (!doc) {
    return { styles: [] };
  }
  return parseStyleDefinitionsFromDocument(doc, theme, resolvedStyles);
}
function parseStyleDefinitionsFromDocument(doc, theme, resolvedStyles) {
  const result = {
    styles: []
  };
  try {
    const docDefaultsEl = findChild(doc, "w", "docDefaults");
    const parsedDocDefaults = parseDocDefaults(docDefaultsEl, theme);
    if (parsedDocDefaults) {
      result.docDefaults = parsedDocDefaults;
    }
    const latentStylesEl = findChild(doc, "w", "latentStyles");
    if (latentStylesEl) {
      const latentStyles = {
        defLockedState: parseOnOffValue(getAttribute(latentStylesEl, "w", "defLockedState")) ?? false,
        defSemiHidden: parseOnOffValue(getAttribute(latentStylesEl, "w", "defSemiHidden")) ?? false,
        defUnhideWhenUsed: parseOnOffValue(getAttribute(latentStylesEl, "w", "defUnhideWhenUsed")) ?? false,
        defQFormat: parseOnOffValue(getAttribute(latentStylesEl, "w", "defQFormat")) ?? false
      };
      const defUIPriority = parseNumericAttribute(latentStylesEl, "w", "defUIPriority");
      if (defUIPriority !== undefined) {
        latentStyles.defUIPriority = defUIPriority;
      }
      const count = parseNumericAttribute(latentStylesEl, "w", "count");
      if (count !== undefined) {
        latentStyles.count = count;
      }
      result.latentStyles = latentStyles;
    }
    const styleMap = resolvedStyles ?? parseStylesFromDocument(doc, theme);
    result.styles = Array.from(styleMap.values());
  } catch {}
  return result;
}
function parseStylesPackage(stylesXml, theme) {
  const doc = parseXmlDocument(stylesXml);
  if (!doc) {
    return {
      styleDefinitions: { styles: [] },
      styles: new Map
    };
  }
  const styles = parseStylesFromDocument(doc, theme);
  return {
    styleDefinitions: parseStyleDefinitionsFromDocument(doc, theme, styles),
    styles
  };
}
function getResolvedStyle(styleId, styleMap) {
  return styleMap.get(styleId);
}
function getDefaultParagraphStyle(styleMap) {
  return resolveDefaultParagraphStyle(styleMap.values());
}
function getDefaultCharacterStyle(styleMap) {
  for (const style of styleMap.values()) {
    if (style.type === "character" && style.default) {
      return style;
    }
  }
  return;
}
function getStylesByType(styleMap, type) {
  const result = [];
  for (const style of styleMap.values()) {
    if (style.type === type) {
      result.push(style);
    }
  }
  return result;
}
export {
  getDefaultCharacterStyle,
  getDefaultParagraphStyle,
  getResolvedStyle,
  getStylesByType,
  parseStyleDefinitions,
  parseStyles,
  parseStylesPackage,
  resolveStyleInheritance
};
