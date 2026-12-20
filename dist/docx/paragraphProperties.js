// src/docx/paragraphProperties.ts
import {
  outlineLevelFromStatedValue,
  paragraphSpacingExplicit
} from "@stll/docx-core/model";
import { hangingFirstLineIndent } from "../utils/units.js";
import { readAttributeBag } from "./attributeRemainder.js";
import { parseBorderSpec } from "./borderParser.js";
import {
  CAPTURE,
  dispatchChildrenWithContext,
  ownedElsewhere,
  sequencePositions
} from "./containerChildren.js";
import { readParagraphNumbering } from "./numberingReference.js";
import {
  FrameWrapSchema,
  FrameXAlignSchema,
  FrameYAlignSchema,
  LineSpacingRuleSchema,
  narrowEnum,
  ParagraphAlignmentSchema,
  TabLeaderSchema,
  TabStopAlignmentSchema
} from "./parserEnums.js";
import {
  FRAME_ATTRIBUTES,
  INDENTATION_ATTRIBUTES,
  SPACING_ATTRIBUTES,
  TAB_STOP_ATTRIBUTES
} from "./propertyElementAttributes.js";
import { parseRunProperties, RUN_PROPERTY_OWNERS } from "./runParser.js";
import { parseShading } from "./shadingParser.js";
import { numericAttributeAnySpelling } from "./strictNames.js";
import { captureVerbatimXml } from "./verbatimCapture.js";
import {
  findChild,
  findChildren,
  getAttribute,
  parseBooleanElement,
  parseNumericAttribute,
  parseOnOffAttribute,
  parseOnOffChild
} from "./xmlParser.js";
function parseTabStops(tabs) {
  if (!tabs) {
    return;
  }
  const tabElements = findChildren(tabs, "w", "tab");
  if (tabElements.length === 0) {
    return;
  }
  const result = [];
  for (const tab of tabElements) {
    const pos = parseNumericAttribute(tab, "w", "pos");
    const alignment = narrowEnum(getAttribute(tab, "w", "val"), TabStopAlignmentSchema);
    if (pos !== undefined && alignment) {
      const tabStop = {
        position: pos,
        alignment
      };
      const leader = narrowEnum(getAttribute(tab, "w", "leader"), TabLeaderSchema);
      if (leader && leader !== "none") {
        tabStop.leader = leader;
      }
      const preservedAttributes = readAttributeBag(tab, TAB_STOP_ATTRIBUTES);
      if (preservedAttributes) {
        tabStop.preservedAttributes = preservedAttributes;
      }
      result.push(tabStop);
    }
  }
  return result.length > 0 ? result : undefined;
}
function parseFrameProperties(framePr) {
  if (!framePr) {
    return;
  }
  const frame = {};
  const dropCap = getAttribute(framePr, "w", "dropCap");
  if (dropCap === "none" || dropCap === "drop" || dropCap === "margin") {
    frame.dropCap = dropCap;
  }
  const lines = parseNumericAttribute(framePr, "w", "lines");
  if (lines !== undefined) {
    frame.lines = lines;
  }
  const w = parseNumericAttribute(framePr, "w", "w");
  if (w !== undefined) {
    frame.width = w;
  }
  const h = parseNumericAttribute(framePr, "w", "h");
  if (h !== undefined) {
    frame.height = h;
  }
  const hSpace = parseNumericAttribute(framePr, "w", "hSpace");
  if (hSpace !== undefined) {
    frame.hSpace = hSpace;
  }
  const vSpace = parseNumericAttribute(framePr, "w", "vSpace");
  if (vSpace !== undefined) {
    frame.vSpace = vSpace;
  }
  const hAnchor = getAttribute(framePr, "w", "hAnchor");
  if (hAnchor === "text" || hAnchor === "margin" || hAnchor === "page") {
    frame.hAnchor = hAnchor;
  }
  const vAnchor = getAttribute(framePr, "w", "vAnchor");
  if (vAnchor === "text" || vAnchor === "margin" || vAnchor === "page") {
    frame.vAnchor = vAnchor;
  }
  const x = parseNumericAttribute(framePr, "w", "x");
  if (x !== undefined) {
    frame.x = x;
  }
  const y = parseNumericAttribute(framePr, "w", "y");
  if (y !== undefined) {
    frame.y = y;
  }
  const xAlign = narrowEnum(getAttribute(framePr, "w", "xAlign"), FrameXAlignSchema);
  if (xAlign) {
    frame.xAlign = xAlign;
  }
  const yAlign = narrowEnum(getAttribute(framePr, "w", "yAlign"), FrameYAlignSchema);
  if (yAlign) {
    frame.yAlign = yAlign;
  }
  const wrap = narrowEnum(getAttribute(framePr, "w", "wrap"), FrameWrapSchema);
  if (wrap) {
    frame.wrap = wrap;
  }
  if (Object.keys(frame).length === 0) {
    return;
  }
  const preservedAttributes = readAttributeBag(framePr, FRAME_ATTRIBUTES);
  if (preservedAttributes) {
    frame.preservedAttributes = preservedAttributes;
  }
  return frame;
}
var readOnce = (name, read) => (child, { formatting, taken }) => {
  if (taken.has(name) || !read(child, formatting)) {
    return CAPTURE;
  }
  taken.add(name);
  return;
};
var readToggle = (name, field) => readOnce(name, (child, formatting) => {
  formatting[field] = parseBooleanElement(child);
  return true;
});
var PARAGRAPH_PROPERTY_HANDLERS = {
  pStyle: readOnce("pStyle", (child, formatting) => {
    const val = getAttribute(child, "w", "val");
    if (!val) {
      return false;
    }
    formatting.styleId = val;
    return true;
  }),
  keepNext: readToggle("keepNext", "keepNext"),
  keepLines: readToggle("keepLines", "keepLines"),
  pageBreakBefore: readToggle("pageBreakBefore", "pageBreakBefore"),
  framePr: readOnce("framePr", (child, formatting) => {
    const frame = parseFrameProperties(child);
    if (frame === undefined) {
      return false;
    }
    formatting.frame = frame;
    return true;
  }),
  widowControl: readToggle("widowControl", "widowControl"),
  numPr: readOnce("numPr", (child, formatting) => {
    const stated = readParagraphNumbering(child);
    if (stated !== undefined) {
      formatting.numPr = stated;
    }
    const numberingChange = findChild(child, "w", "numberingChange");
    if (numberingChange) {
      formatting.numberingChangeXml = captureVerbatimXml(numberingChange);
    }
    const numberingInsertion = findChild(child, "w", "ins");
    if (numberingInsertion) {
      formatting.numberingInsertionXml = captureVerbatimXml(numberingInsertion);
    }
    const statedLevel = parseNumericAttribute(findChild(child, "w", "ilvl"), "w", "val");
    return stated !== undefined || numberingChange !== null || numberingInsertion !== null || statedLevel === -1;
  }),
  suppressLineNumbers: readToggle("suppressLineNumbers", "suppressLineNumbers"),
  pBdr: readOnce("pBdr", (child, formatting) => {
    const borders = {};
    for (const side of PARAGRAPH_BORDER_SIDES) {
      const border = parseBorderSpec(findChild(child, "w", side));
      if (border) {
        borders[side] = border;
      }
    }
    if (Object.keys(borders).length === 0) {
      return false;
    }
    formatting.borders = borders;
    return true;
  }),
  shd: readOnce("shd", (child, formatting) => {
    const shading = parseShading(child);
    if (shading === undefined) {
      return false;
    }
    formatting.shading = shading;
    return true;
  }),
  tabs: readOnce("tabs", (child, formatting) => {
    const tabs = parseTabStops(child);
    if (tabs === undefined) {
      return false;
    }
    formatting.tabs = tabs;
    return true;
  }),
  suppressAutoHyphens: readToggle("suppressAutoHyphens", "suppressAutoHyphens"),
  kinsoku: readToggle("kinsoku", "kinsoku"),
  wordWrap: CAPTURE,
  overflowPunct: readToggle("overflowPunct", "overflowPunctuation"),
  topLinePunct: CAPTURE,
  autoSpaceDE: readToggle("autoSpaceDE", "autoSpaceDE"),
  autoSpaceDN: readToggle("autoSpaceDN", "autoSpaceDN"),
  bidi: readToggle("bidi", "bidi"),
  adjustRightInd: CAPTURE,
  snapToGrid: readToggle("snapToGrid", "snapToGrid"),
  spacing: readOnce("spacing", (child, formatting) => readParagraphSpacing(child, formatting)),
  ind: readOnce("ind", (child, formatting) => readParagraphIndentation(child, formatting)),
  contextualSpacing: readToggle("contextualSpacing", "contextualSpacing"),
  mirrorIndents: CAPTURE,
  suppressOverlap: CAPTURE,
  jc: readOnce("jc", (child, formatting) => {
    const val = narrowEnum(getAttribute(child, "w", "val"), ParagraphAlignmentSchema);
    if (!val) {
      return false;
    }
    formatting.alignment = val;
    return true;
  }),
  textDirection: CAPTURE,
  textAlignment: CAPTURE,
  textboxTightWrap: CAPTURE,
  outlineLvl: readOnce("outlineLvl", (child, formatting) => {
    const val = parseNumericAttribute(child, "w", "val");
    const level = val === undefined ? undefined : outlineLevelFromStatedValue(val);
    if (level === undefined) {
      return val === -1;
    }
    formatting.outlineLevel = level;
    return true;
  }),
  divId: CAPTURE,
  cnfStyle: CAPTURE,
  rPr: ownedElsewhere({
    container: "paragraph-properties",
    child: "rPr",
    reader: "paragraphProperties#parseParagraphProperties"
  }),
  sectPr: ownedElsewhere({
    container: "paragraph-properties",
    child: "sectPr",
    reader: "sectionParser#parseSectionProperties"
  }),
  pPrChange: ownedElsewhere({
    container: "paragraph-properties",
    child: "pPrChange",
    reader: "paragraphParser#parseParagraphPropertyChanges"
  })
};
function parseParagraphProperties(pPr, theme) {
  if (!pPr) {
    return;
  }
  const formatting = {};
  const preserved = dispatchChildrenWithContext({
    element: pPr,
    container: "paragraph-properties",
    capturePosition: sequencePositions("paragraph-properties", pPr),
    handlers: PARAGRAPH_PROPERTY_HANDLERS,
    context: { formatting, taken: new Set }
  });
  const rPr = findChild(pPr, "w", "rPr");
  if (rPr) {
    const runPropsResult = parseRunProperties(rPr, theme, RUN_PROPERTY_OWNERS.paragraphMark);
    if (runPropsResult !== undefined) {
      formatting.runProperties = runPropsResult;
    }
    const specVanish = parseOnOffChild(rPr, "w", "specVanish");
    if (specVanish !== undefined) {
      formatting.runInWithNext = specVanish;
    }
  }
  if (preserved) {
    formatting.preserved = preserved;
  }
  return Object.keys(formatting).length > 0 ? formatting : undefined;
}
var PARAGRAPH_BORDER_SIDES = [
  "top",
  "left",
  "bottom",
  "right",
  "between",
  "bar"
];
var readParagraphSpacing = (spacing, formatting) => {
  const before = parseNumericAttribute(spacing, "w", "before");
  if (before !== undefined) {
    formatting.spaceBefore = before;
  }
  const after = parseNumericAttribute(spacing, "w", "after");
  if (after !== undefined) {
    formatting.spaceAfter = after;
  }
  const line = parseNumericAttribute(spacing, "w", "line");
  if (line !== undefined) {
    formatting.lineSpacing = line;
  }
  const spacingExplicit = paragraphSpacingExplicit(formatting);
  if (spacingExplicit !== undefined) {
    formatting.spacingExplicit = spacingExplicit;
  }
  const lineRule = narrowEnum(getAttribute(spacing, "w", "lineRule"), LineSpacingRuleSchema);
  if (lineRule) {
    formatting.lineSpacingRule = lineRule;
  }
  const beforeAutospacing = parseOnOffAttribute(spacing, "w", "beforeAutospacing");
  if (beforeAutospacing !== undefined) {
    formatting.beforeAutospacing = beforeAutospacing;
  }
  const afterAutospacing = parseOnOffAttribute(spacing, "w", "afterAutospacing");
  if (afterAutospacing !== undefined) {
    formatting.afterAutospacing = afterAutospacing;
  }
  const taken = before !== undefined || after !== undefined || line !== undefined || lineRule !== undefined || beforeAutospacing !== undefined || afterAutospacing !== undefined;
  if (!taken) {
    return false;
  }
  const preservedAttributes = readAttributeBag(spacing, SPACING_ATTRIBUTES);
  if (preservedAttributes) {
    formatting.spacingPreservedAttributes = preservedAttributes;
  }
  return true;
};
var readParagraphIndentation = (ind, formatting) => {
  const left = numericAttributeAnySpelling(ind, "CT_Ind @left");
  if (left !== undefined) {
    formatting.indentLeft = left;
  }
  const right = numericAttributeAnySpelling(ind, "CT_Ind @right");
  if (right !== undefined) {
    formatting.indentRight = right;
  }
  const firstLine = parseNumericAttribute(ind, "w", "firstLine");
  if (firstLine !== undefined) {
    formatting.indentFirstLine = firstLine;
  }
  const hanging = parseNumericAttribute(ind, "w", "hanging");
  if (hanging !== undefined) {
    formatting.indentFirstLine = hangingFirstLineIndent(hanging);
    formatting.hangingIndent = true;
  }
  const taken = left !== undefined || right !== undefined || firstLine !== undefined || hanging !== undefined;
  if (!taken) {
    return false;
  }
  const preservedAttributes = readAttributeBag(ind, INDENTATION_ATTRIBUTES);
  if (preservedAttributes) {
    formatting.indentPreservedAttributes = preservedAttributes;
  }
  return true;
};
export {
  parseParagraphProperties
};
