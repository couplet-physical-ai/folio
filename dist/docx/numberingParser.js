// src/docx/numberingParser.ts
import {
  numberingLevelHasMarkerSlot,
  resolveNumberingLevel
} from "@stll/docx-core/model";
import {
  attributeRemainder,
  DERIVED_PART_ROOT_ATTRIBUTES
} from "./attributeRemainder.js";
import {
  CAPTURE,
  dispatchChildrenWithContext,
  sequencePositions
} from "./containerChildren.js";
import { isNumberingReference } from "./numberingReference.js";
import {
  formatOoxmlCounter as formatOoxmlCounter2,
  padDecimal
} from "./ooxmlCounterFormatter.js";
import { formatOoxmlCounter } from "./ooxmlCounterFormatter.js";
import { parseParagraphProperties } from "./paragraphProperties.js";
import {
  LevelSuffixSchema,
  narrowEnum,
  NumberFormatSchema,
  ParagraphAlignmentSchema
} from "./parserEnums.js";
import { parseRunProperties, RUN_PROPERTY_OWNERS } from "./runParser.js";
import {
  findChild,
  getAttribute,
  parseBooleanElement,
  parseNumericAttribute,
  parseOnOffAttribute,
  parseXmlDocument
} from "./xmlParser.js";
var MODELLED_ABSTRACT_NUM_ATTRIBUTES = new Set([
  "abstractNumId"
]);
var MODELLED_LVL_ATTRIBUTES = new Set([
  "ilvl",
  "tplc",
  "tentative"
]);
var MODELLED_NUM_ATTRIBUTES = new Set(["numId"]);
var MODELLED_LVL_OVERRIDE_ATTRIBUTES = new Set(["ilvl"]);
var attributeValue = (element) => getAttribute(element, "w", "val") ?? undefined;
var integerValue = (element) => {
  const parsed = parseNumericAttribute(element, "w", "val");
  return parsed === undefined || !Number.isFinite(parsed) ? undefined : parsed;
};
var assignDefined = (target, key, carried) => {
  if (carried === undefined) {
    return;
  }
  target[key] = carried;
};
var NUMBERING_HANDLERS = {
  abstractNum: (child, definitions) => {
    const parsed = parseAbstractNumbering(child);
    if (parsed) {
      definitions.abstractNums.push(parsed);
    }
  },
  num: (child, definitions) => {
    const parsed = parseNumberingInstance(child);
    if (parsed) {
      definitions.nums.push(parsed);
    }
  },
  numPicBullet: CAPTURE,
  numIdMacAtCleanup: CAPTURE
};
function parseNumbering(numberingXml) {
  const definitions = {
    abstractNums: [],
    nums: []
  };
  if (!numberingXml) {
    return createNumberingMap(definitions);
  }
  const root = parseXmlDocument(numberingXml);
  if (!root) {
    return createNumberingMap(definitions);
  }
  const preserved = dispatchChildrenWithContext({
    element: root,
    container: "w:numbering",
    capturePosition: sequencePositions("w:numbering", root),
    handlers: NUMBERING_HANDLERS,
    context: definitions
  });
  if (preserved !== undefined) {
    definitions.preserved = preserved;
  }
  const preservedAttributes = attributeRemainder({
    element: root,
    modelled: DERIVED_PART_ROOT_ATTRIBUTES
  });
  if (preservedAttributes !== undefined) {
    definitions.preservedAttributes = preservedAttributes;
  }
  return createNumberingMap(definitions);
}
var ABSTRACT_NUM_HANDLERS = {
  nsid: (child, abstractNum) => assignDefined(abstractNum, "nsid", attributeValue(child)),
  multiLevelType: (child, abstractNum) => assignDefined(abstractNum, "multiLevelType", narrow(attributeValue(child), MULTI_LEVEL_TYPES)),
  tmpl: (child, abstractNum) => assignDefined(abstractNum, "tmpl", attributeValue(child)),
  name: (child, abstractNum) => assignDefined(abstractNum, "name", attributeValue(child)),
  styleLink: (child, abstractNum) => assignDefined(abstractNum, "styleLink", attributeValue(child)),
  numStyleLink: (child, abstractNum) => assignDefined(abstractNum, "numStyleLink", attributeValue(child)),
  lvl: (child, abstractNum) => {
    const level = parseListLevel(child);
    if (level) {
      abstractNum.levels.push(level);
    }
  }
};
function parseAbstractNumbering(element) {
  const abstractNumIdStr = getAttribute(element, "w", "abstractNumId");
  if (abstractNumIdStr === null) {
    return null;
  }
  const abstractNumId = Number.parseInt(abstractNumIdStr, 10);
  if (Number.isNaN(abstractNumId)) {
    return null;
  }
  const abstractNum = {
    abstractNumId,
    levels: []
  };
  const preserved = dispatchChildrenWithContext({
    element,
    container: "w:abstractNum",
    capturePosition: sequencePositions("w:abstractNum", element),
    handlers: ABSTRACT_NUM_HANDLERS,
    context: abstractNum
  });
  if (preserved !== undefined) {
    abstractNum.preserved = preserved;
  }
  const preservedAttributes = attributeRemainder({
    element,
    modelled: MODELLED_ABSTRACT_NUM_ATTRIBUTES
  });
  if (preservedAttributes !== undefined) {
    abstractNum.preservedAttributes = preservedAttributes;
  }
  abstractNum.levels.sort((a, b) => a.ilvl - b.ilvl);
  return abstractNum;
}
var MULTI_LEVEL_TYPES = [
  "hybridMultilevel",
  "multilevel",
  "singleLevel"
];
var narrow = (carried, members) => members.find((member) => member === carried);
var NUMBERING_INSTANCE_HANDLERS = {
  abstractNumId: (child, walk) => {
    if (walk.abstractNumId !== undefined) {
      return;
    }
    walk.abstractNumId = integerValue(child);
  },
  lvlOverride: (child, { levelOverrides }) => {
    const override = parseLevelOverride(child);
    if (override) {
      levelOverrides.push(override);
    }
  }
};
function parseNumberingInstance(element) {
  const numIdStr = getAttribute(element, "w", "numId");
  if (numIdStr === null) {
    return null;
  }
  const numId = Number.parseInt(numIdStr, 10);
  if (Number.isNaN(numId)) {
    return null;
  }
  const walk = {
    abstractNumId: undefined,
    levelOverrides: []
  };
  const preserved = dispatchChildrenWithContext({
    element,
    container: "w:num",
    capturePosition: sequencePositions("w:num", element),
    handlers: NUMBERING_INSTANCE_HANDLERS,
    context: walk
  });
  const { abstractNumId, levelOverrides } = walk;
  if (abstractNumId === undefined) {
    return null;
  }
  const instance = { numId, abstractNumId };
  if (levelOverrides.length > 0) {
    instance.levelOverrides = levelOverrides;
  }
  if (preserved !== undefined) {
    instance.preserved = preserved;
  }
  const preservedAttributes = attributeRemainder({
    element,
    modelled: MODELLED_NUM_ATTRIBUTES
  });
  if (preservedAttributes !== undefined) {
    instance.preservedAttributes = preservedAttributes;
  }
  return instance;
}
var LEVEL_OVERRIDE_HANDLERS = {
  startOverride: (child, override) => {
    const start = integerValue(child);
    if (start !== undefined && override.startOverride === undefined) {
      override.startOverride = start;
    }
  },
  lvl: (child, override) => {
    const level = parseListLevel(child);
    if (level && override.lvl === undefined) {
      override.lvl = level;
    }
  }
};
function parseLevelOverride(element) {
  const ilvl = parseNumericAttribute(element, "w", "ilvl");
  if (ilvl === undefined) {
    return null;
  }
  const override = { ilvl };
  const preserved = dispatchChildrenWithContext({
    element,
    container: "w:lvlOverride",
    capturePosition: sequencePositions("w:lvlOverride", element),
    handlers: LEVEL_OVERRIDE_HANDLERS,
    context: override
  });
  if (preserved !== undefined) {
    override.preserved = preserved;
  }
  const preservedAttributes = attributeRemainder({
    element,
    modelled: MODELLED_LVL_OVERRIDE_ATTRIBUTES
  });
  if (preservedAttributes !== undefined) {
    override.preservedAttributes = preservedAttributes;
  }
  return override;
}
var LIST_LEVEL_HANDLERS = {
  start: (child, level) => assignDefined(level, "start", integerValue(child)),
  numFmt: (child, level) => {
    const resolved = resolveNumFmt(child);
    if (resolved === null) {
      return CAPTURE;
    }
    Object.assign(level, resolved);
    return;
  },
  lvlRestart: (child, level) => assignDefined(level, "lvlRestart", integerValue(child)),
  pStyle: (child, level) => assignDefined(level, "pStyle", attributeValue(child)),
  isLgl: (child, level) => assignDefined(level, "isLgl", parseBooleanElement(child)),
  suff: (child, level) => assignDefined(level, "suffix", narrowEnum(attributeValue(child), LevelSuffixSchema)),
  lvlText: (child, level) => {
    assignDefined(level, "lvlText", attributeValue(child) ?? "");
    const isNull = parseOnOffAttribute(child, "w", "null");
    if (isNull !== undefined) {
      level.lvlTextNull = isNull;
    }
  },
  lvlPicBulletId: (child, level) => assignDefined(level, "lvlPicBulletId", integerValue(child)),
  legacy: (child, level) => assignDefined(level, "legacy", legacyOf(child)),
  lvlJc: (child, level) => assignDefined(level, "lvlJc", narrowEnum(attributeValue(child), ParagraphAlignmentSchema)),
  pPr: (child, level) => assignDefined(level, "pPr", parseParagraphProperties(child, null) ?? {}),
  rPr: (child, level) => assignDefined(level, "rPr", parseRunProperties(child, null, RUN_PROPERTY_OWNERS.standalone) ?? {})
};
var LIST_LEVEL_UNDECLARED = {
  AlternateContent: () => {
    return;
  }
};
function parseListLevel(element) {
  const ilvl = parseNumericAttribute(element, "w", "ilvl");
  if (ilvl === undefined) {
    return null;
  }
  const level = {
    ilvl,
    numFmt: "decimal",
    lvlText: ""
  };
  const alternateEl = findChild(element, "mc", "AlternateContent");
  const preserved = dispatchChildrenWithContext({
    element,
    container: "w:lvl",
    capturePosition: sequencePositions("w:lvl", element),
    handlers: LIST_LEVEL_HANDLERS,
    undeclared: LIST_LEVEL_UNDECLARED,
    context: level
  });
  if (preserved !== undefined) {
    level.preserved = preserved;
  }
  const preservedAttributes = attributeRemainder({
    element,
    modelled: MODELLED_LVL_ATTRIBUTES
  });
  if (preservedAttributes !== undefined) {
    level.preservedAttributes = preservedAttributes;
  }
  const tplc = getAttribute(element, "w", "tplc");
  if (tplc !== null) {
    level.tplc = tplc;
  }
  const tentative = parseOnOffAttribute(element, "w", "tentative");
  if (tentative !== undefined) {
    level.tentative = tentative;
  }
  if (alternateEl && findChild(element, "w", "numFmt") === null) {
    const choiceFmt = resolveNumFmt(findChild(findChild(alternateEl, "mc", "Choice"), "w", "numFmt"));
    const fallbackFmt = resolveNumFmt(findChild(findChild(alternateEl, "mc", "Fallback"), "w", "numFmt"));
    const resolved = choiceFmt && counterFormatOf(choiceFmt) !== "custom" ? choiceFmt : fallbackFmt ?? choiceFmt;
    if (resolved) {
      Object.assign(level, resolved);
    }
  }
  return level;
}
function resolveNumFmt(numFmtEl) {
  if (!numFmtEl) {
    return null;
  }
  const numFmt = narrowEnum(getAttribute(numFmtEl, "w", "val"), NumberFormatSchema);
  if (numFmt === undefined) {
    return null;
  }
  const format = getAttribute(numFmtEl, "w", "format");
  return format === null ? { numFmt } : { numFmt, numFmtFormat: format };
}
function legacyOf(element) {
  const legacy = parseOnOffAttribute(element, "w", "legacy");
  const legacySpace = parseNumericAttribute(element, "w", "legacySpace");
  const legacyIndent = parseNumericAttribute(element, "w", "legacyIndent");
  return {
    ...legacy === undefined ? {} : { legacy },
    ...legacySpace === undefined ? {} : { legacySpace },
    ...legacyIndent === undefined ? {} : { legacyIndent }
  };
}
var customNumberFormatPadWidth = (format) => {
  const firstToken = format?.split(",")[0]?.trim() ?? "";
  if (!/^0+1$/u.test(firstToken)) {
    return;
  }
  return Math.min(firstToken.length, 5);
};
var counterFormatOf = (level) => {
  if (level.numFmt !== "custom") {
    return level.numFmt;
  }
  switch (customNumberFormatPadWidth(level.numFmtFormat)) {
    case 2:
      return "decimalZero";
    case 3:
      return "decimalZero3";
    case 4:
      return "decimalZero4";
    case 5:
      return "decimalZero5";
    default:
      return "custom";
  }
};
var MARKER_ALIGNMENT = {
  start: "left",
  left: "left",
  center: "center",
  end: "right",
  right: "right",
  both: undefined,
  distribute: undefined,
  mediumKashida: undefined,
  highKashida: undefined,
  lowKashida: undefined,
  numTab: undefined,
  thaiDistribute: undefined
};
var markerAlignmentForLevel = (lvlJc) => lvlJc === undefined ? undefined : MARKER_ALIGNMENT[lvlJc];
var markerFormattingFromLevel = (formatting) => {
  if (!formatting) {
    return;
  }
  const markerFormatting = {
    ...formatting.fontFamily !== undefined ? { fontFamily: formatting.fontFamily } : {},
    ...formatting.fontSize !== undefined ? { fontSize: formatting.fontSize } : {},
    ...formatting.fontSizeCs !== undefined ? { fontSizeCs: formatting.fontSizeCs } : {},
    ...formatting.bold !== undefined ? { bold: formatting.bold } : {},
    ...formatting.boldCs !== undefined ? { boldCs: formatting.boldCs } : {},
    ...formatting.italic !== undefined ? { italic: formatting.italic } : {},
    ...formatting.italicCs !== undefined ? { italicCs: formatting.italicCs } : {},
    ...formatting.rtl !== undefined ? { rtl: formatting.rtl } : {},
    ...formatting.cs !== undefined ? { cs: formatting.cs } : {},
    ...formatting.color !== undefined ? { color: formatting.color } : {}
  };
  return Object.keys(markerFormatting).length > 0 ? markerFormatting : undefined;
};
var numberingMapCache = new WeakMap;
function getCachedNumberingMap(definitions) {
  let map = numberingMapCache.get(definitions);
  if (!map) {
    map = createNumberingMap(definitions);
    numberingMapCache.set(definitions, map);
  }
  return map;
}
function createNumberingMap(definitions) {
  const abstractMap = new Map;
  for (const abs of definitions.abstractNums) {
    if (!abstractMap.has(abs.abstractNumId))
      abstractMap.set(abs.abstractNumId, abs);
  }
  const numMap = new Map;
  for (const num of definitions.nums) {
    if (!numMap.has(num.numId))
      numMap.set(num.numId, num);
  }
  return {
    definitions,
    getLevel(numId, ilvl) {
      const resolution = resolveNumberingLevel(definitions, numId, ilvl);
      return resolution.kind === "level" ? resolution.level : null;
    },
    getAbstractNumId(numId) {
      return numMap.get(numId)?.abstractNumId ?? null;
    },
    getAbstract(abstractNumId) {
      return abstractMap.get(abstractNumId) ?? null;
    },
    getInstance(numId) {
      return numMap.get(numId) ?? null;
    },
    hasNumbering(numId) {
      return numMap.has(numId);
    }
  };
}
function computeListRendering(numPr, numbering) {
  const { numId, ilvl = 0 } = numPr;
  if (!isNumberingReference(numId)) {
    return null;
  }
  const level = numbering.getLevel(numId, ilvl);
  if (!level) {
    return null;
  }
  const levelNumFmts = [];
  const levelStarts = [];
  for (let i = 0;i <= ilvl; i += 1) {
    const listLevel = numbering.getLevel(numId, i);
    levelNumFmts.push(level.isLgl || !listLevel ? "decimal" : counterFormatOf(listLevel));
    levelStarts.push(listLevel?.start ?? 1);
  }
  const instance = numbering.getInstance(numId);
  const overrideForLevel = instance?.levelOverrides?.find((override) => override.ilvl === ilvl);
  const rendering = {
    level: ilvl,
    numId,
    marker: level.lvlText,
    markerTemplate: level.lvlText,
    isBullet: level.numFmt === "bullet",
    numFmt: level.isLgl ? "decimal" : counterFormatOf(level),
    levelNumFmts,
    levelStarts
  };
  if (level.isLgl) {
    rendering.isLegal = true;
  }
  if (level.rPr?.hidden) {
    rendering.markerHidden = true;
  }
  const markerFormatting = markerFormattingFromLevel(level.rPr);
  if (markerFormatting) {
    rendering.markerFormatting = markerFormatting;
  }
  if (level.pPr?.tabs?.length) {
    rendering.levelTabs = level.pPr.tabs;
  }
  if (level.rPr?.allCaps) {
    rendering.markerAllCaps = true;
  }
  const markerAlignment = markerAlignmentForLevel(level.lvlJc);
  if (markerAlignment !== undefined) {
    rendering.markerAlignment = markerAlignment;
  }
  if (level.suffix) {
    rendering.markerSuffix = level.suffix;
  }
  if (instance?.abstractNumId !== undefined) {
    rendering.abstractNumId = instance.abstractNumId;
  }
  if (overrideForLevel?.startOverride !== undefined) {
    rendering.startOverride = overrideForLevel.startOverride;
  }
  return rendering;
}
function renderListMarker(lvlText, counters, formats) {
  let result = lvlText;
  for (let i = 1;i <= 9; i++) {
    const placeholder = `%${i}`;
    if (result.includes(placeholder)) {
      const counterIndex = i - 1;
      const counter = counters[counterIndex] ?? 1;
      const format = formats[counterIndex] ?? "decimal";
      const formatted = formatOoxmlCounter(counter, format);
      result = result.replaceAll(placeholder, formatted);
    }
  }
  return result;
}
function getBulletCharacter(level) {
  if (level.lvlText) {
    return level.lvlText;
  }
  const fontFamily = level.rPr?.fontFamily?.ascii || level.rPr?.fontFamily?.hAnsi;
  if (fontFamily) {
    const fontLower = fontFamily.toLowerCase();
    if (fontLower === "symbol") {
      return "•";
    }
    if (fontLower.includes("wingding")) {
      return "❑";
    }
  }
  return "•";
}
function isBulletLevel(level) {
  return level.numFmt === "bullet" || level.numFmt === "none";
}
var numberingLevelUsesBulletMarker = (level) => level?.numFmt === "bullet";
export {
  computeListRendering,
  counterFormatOf,
  createNumberingMap,
  customNumberFormatPadWidth,
  formatOoxmlCounter2 as formatNumber,
  getBulletCharacter,
  getCachedNumberingMap,
  isBulletLevel,
  markerAlignmentForLevel,
  markerFormattingFromLevel,
  numberingLevelHasMarkerSlot,
  numberingLevelUsesBulletMarker,
  padDecimal,
  parseNumbering,
  renderListMarker
};
