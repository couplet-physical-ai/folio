// src/controller/canonicalClipboardResources.ts
import { panic, Result } from "better-result";
import {
  BODY_TEXT_OUTLINE_LEVEL,
  isThemeColor,
  NO_PARAGRAPH_NUMBERING,
  themeColorSlot
} from "@stll/docx-core/model";
import {
  DOCUMENT_OP_REFUSAL_REASONS,
  DOCUMENT_OP_TYPES,
  DocumentOpRefusal
} from "@stll/docx-core/ops";
import { visitParagraphRuns } from "../docx/paragraphTraversal.js";
import { resolveStyleInheritance } from "../docx/styleParser.js";
import { resolveParagraphBodyRunFormatting } from "../prosemirror/runStyleFormatting.js";
import { cascadeStyleTextFormatting } from "../prosemirror/styles/styleToggleCascade.js";
import { createStyleEngine } from "../style-engine/styleEngine.js";
import { FONT_THEME_VALUES } from "../types/documentEnumValues.js";
import { writableCopy } from "../types/documentModel.js";
import { isValidHexColor, resolveColorToHex } from "../utils/colorResolver.js";
import { resolveThemeFont } from "../utils/fontResolver.js";
import { mergeParagraphFormatting } from "../utils/paragraphFormattingMerge.js";
var STYLE_REFERENCE_FIELDS = new Set([
  "styleId",
  "basedOn",
  "next",
  "link",
  "pStyle",
  "numStyleLink",
  "styleLink"
]);
var visitReferences = (value, visitor) => {
  if (typeof value !== "object" || value === null)
    return;
  if (Array.isArray(value)) {
    for (const item of value)
      visitReferences(item, visitor);
    return;
  }
  for (const [key, item] of Object.entries(value)) {
    if (key === "listRendering")
      continue;
    visitor(key, item, value);
    visitReferences(item, visitor);
  }
};
var flattenClipboardStyleReferences = (paragraphs) => {
  visitReferences(paragraphs, (key, _value, owner) => {
    if (STYLE_REFERENCE_FIELDS.has(key))
      Reflect.deleteProperty(owner, key);
  });
};
var refused = (message) => Result.err(new DocumentOpRefusal({
  opType: DOCUMENT_OP_TYPES.SET_PACKAGE_RESOURCES,
  reason: DOCUMENT_OP_REFUSAL_REASONS.STRUCTURE_MISMATCH,
  message
}));
var THEME_FONT_SLOTS = new Map(Object.entries({
  asciiTheme: "ascii",
  hAnsiTheme: "hAnsi",
  eastAsiaTheme: "eastAsia",
  csTheme: "cs"
}));
var THEME_FONT_REFERENCES = new Set(FONT_THEME_VALUES);
var lowerSourceTheme = ({
  value,
  source
}) => {
  let unavailable;
  visitReferences(value, (key, item, owner) => {
    if (unavailable !== undefined)
      return;
    const fontSlot = THEME_FONT_SLOTS.get(key);
    if (fontSlot !== undefined && typeof item === "string") {
      const explicit = Reflect.get(owner, fontSlot);
      const resolved = THEME_FONT_REFERENCES.has(item) ? resolveThemeFont(item, source.package.theme?.fontScheme) : null;
      const font = resolved || (typeof explicit === "string" ? explicit : undefined);
      if (font === undefined || font.length === 0) {
        unavailable = `The source package does not resolve theme font ${item}.`;
        return;
      }
      Reflect.set(owner, fontSlot, font);
      Reflect.deleteProperty(owner, key);
      return;
    }
    if (key !== "themeColor")
      return;
    if (item === "none")
      return;
    if (Reflect.get(owner, "auto") === true) {
      Reflect.deleteProperty(owner, "themeColor");
      Reflect.deleteProperty(owner, "themeTint");
      Reflect.deleteProperty(owner, "themeShade");
      return;
    }
    const rgb = Reflect.get(owner, "rgb");
    const tint = Reflect.get(owner, "themeTint");
    const shade = Reflect.get(owner, "themeShade");
    if (typeof item !== "string" || !isThemeColor(item)) {
      if (typeof rgb !== "string" || !isValidHexColor(rgb)) {
        unavailable = "A source theme colour has no known slot or explicit RGB value.";
        return;
      }
      Reflect.deleteProperty(owner, "themeColor");
      Reflect.deleteProperty(owner, "themeTint");
      Reflect.deleteProperty(owner, "themeShade");
      return;
    }
    const slot = themeColorSlot(item);
    const schemeColour = slot === undefined ? undefined : source.package.theme?.colorScheme?.[slot];
    if (schemeColour === undefined || !isValidHexColor(schemeColour)) {
      unavailable = `The source package does not resolve theme colour ${item}.`;
      return;
    }
    const color = {
      themeColor: item,
      ...typeof rgb === "string" ? { rgb } : {},
      ...typeof tint === "string" ? { themeTint: tint } : {},
      ...typeof shade === "string" ? { themeShade: shade } : {}
    };
    const resolved = resolveColorToHex(color, source.package.theme);
    if (resolved === undefined) {
      unavailable = `The source package does not resolve theme colour ${item}.`;
      return;
    }
    Reflect.set(owner, "rgb", resolved);
    Reflect.deleteProperty(owner, "themeColor");
    Reflect.deleteProperty(owner, "themeTint");
    Reflect.deleteProperty(owner, "themeShade");
  });
  return unavailable === undefined ? Result.ok(undefined) : refused(unavailable);
};
var NEUTRAL_PARAGRAPH_PROPERTIES = {
  bidi: false,
  keepNext: false,
  keepLines: false,
  widowControl: true,
  pageBreakBefore: false,
  contextualSpacing: false,
  beforeAutospacing: false,
  afterAutospacing: false,
  hangingIndent: false,
  suppressLineNumbers: false,
  suppressAutoHyphens: false,
  runInWithNext: false,
  alignment: "start",
  indentLeft: 0,
  indentRight: 0,
  indentFirstLine: 0,
  outlineLevel: BODY_TEXT_OUTLINE_LEVEL,
  numPr: NO_PARAGRAPH_NUMBERING,
  tabs: [],
  spaceBefore: 0,
  spaceAfter: 0,
  lineSpacing: 240,
  lineSpacingRule: "auto"
};
var NEUTRAL_RUN_PROPERTIES = {
  color: { auto: true },
  highlight: "none",
  underline: { style: "none" },
  spacing: 0,
  position: 0,
  kerning: 0,
  vertAlign: "baseline"
};
var materializeClipboardDefaults = ({
  source,
  destination,
  paragraphs
}) => {
  const sourceDefinitions = structuredClone(source.package.styles);
  if (sourceDefinitions !== undefined) {
    const sourceMap = new Map(sourceDefinitions.styles.map((style) => [style.styleId, style]));
    sourceDefinitions.styles = sourceDefinitions.styles.map((style) => resolveStyleInheritance(style, sourceMap));
  }
  const engine = createStyleEngine(sourceDefinitions);
  const destinationDefaults = createStyleEngine(destination.package.styles).resolveParagraphStyle(undefined);
  const neutralizeBooleanDefaults = (formatting, defaults) => {
    for (const [key, value] of Object.entries(defaults ?? {})) {
      if (typeof value === "boolean" && Reflect.get(formatting, key) === undefined)
        Reflect.set(formatting, key, false);
    }
  };
  let unavailable;
  const recordRefusal = (message) => {
    unavailable ??= message;
  };
  for (const paragraph of paragraphs) {
    const authored = paragraph.formatting;
    const implicitStyle = engine.getDefaultParagraphStyle();
    const styleId = authored?.styleId ?? implicitStyle?.styleId;
    const resolved = engine.resolveParagraphStyle(styleId);
    const resolvedFormatting = mergeParagraphFormatting(resolved.paragraphFormatting, authored);
    let formatting;
    if (resolvedFormatting !== undefined)
      formatting = writableCopy(resolvedFormatting);
    else if (destinationDefaults.paragraphFormatting !== undefined)
      formatting = {};
    if (formatting !== undefined) {
      if (authored?.numPr === undefined && sourceDefinitions?.docDefaults?.pPr?.numPr === undefined)
        delete formatting.numPr;
      if (authored?.numPrFromStyle === undefined)
        delete formatting.numPrFromStyle;
      if (authored?.preserved !== undefined)
        formatting.preserved = authored.preserved;
      for (const [key, value] of Object.entries(destinationDefaults.paragraphFormatting ?? {})) {
        if (key === "preserved" || key === "styleId" || key === "runProperties" || key === "spacingExplicit" || value === undefined || Reflect.get(formatting, key) !== undefined || Reflect.get(resolved.paragraphFormatting ?? {}, key) !== undefined)
          continue;
        const neutral = Reflect.get(NEUTRAL_PARAGRAPH_PROPERTIES, key);
        if (neutral === undefined) {
          recordRefusal(`The source package does not resolve inherited paragraph property ${key}.`);
          continue;
        }
        Reflect.set(formatting, key, structuredClone(neutral));
      }
      if (authored?.styleId === undefined && implicitStyle !== undefined && engine.hasStyle(implicitStyle.styleId))
        formatting.styleId = implicitStyle.styleId;
      paragraph.formatting = formatting;
    }
    const inherited = resolveParagraphBodyRunFormatting({
      styleId,
      styleResolver: engine
    });
    const materializeRun = (direct) => {
      const named = direct?.styleId;
      const cascade = writableCopy(cascadeStyleTextFormatting([
        {
          cascade: named === undefined ? inherited.defaultToggleCascade : inherited.baseToggleCascade,
          type: "carried"
        },
        {
          formatting: named === undefined ? undefined : engine.getRunStyleOwnProperties(named),
          type: "style"
        },
        { formatting: direct, type: "direct" }
      ]).formatting ?? {});
      neutralizeBooleanDefaults(cascade, destinationDefaults.runFormatting);
      const themeLowered = lowerSourceTheme({ value: cascade, source });
      if (themeLowered.isErr())
        recordRefusal(themeLowered.error.message);
      for (const [slot, value] of Object.entries(destinationDefaults.runFormatting?.fontFamily ?? {})) {
        const concreteSlot = THEME_FONT_SLOTS.get(slot) ?? slot;
        if (value === undefined || Reflect.get(cascade.fontFamily ?? {}, concreteSlot) !== undefined)
          continue;
        if (slot === "hint") {
          cascade.fontFamily = { ...cascade.fontFamily, hint: "default" };
          continue;
        }
        recordRefusal(`The source package does not resolve inherited font slot ${slot}.`);
      }
      for (const [key, value] of Object.entries(destinationDefaults.runFormatting ?? {})) {
        if (key === "preserved" || key === "styleId" || value === undefined || Reflect.get(cascade, key) !== undefined)
          continue;
        const neutral = Reflect.get(NEUTRAL_RUN_PROPERTIES, key);
        if (neutral === undefined) {
          recordRefusal(`The source package does not resolve inherited run property ${key}.`);
          continue;
        }
        Reflect.set(cascade, key, structuredClone(neutral));
      }
      if (direct?.preserved !== undefined)
        cascade.preserved = direct.preserved;
      return cascade;
    };
    visitParagraphRuns(paragraph, (run) => {
      const runFormatting = materializeRun(run.formatting);
      if (runFormatting !== undefined)
        run.formatting = runFormatting;
      for (const change of run.propertyChanges ?? []) {
        const previous = materializeRun(change.previousFormatting);
        const current = materializeRun(change.currentFormatting);
        if (previous !== undefined)
          change.previousFormatting = previous;
        if (current !== undefined && Object.hasOwn(change, "currentFormatting"))
          change.currentFormatting = current;
      }
    });
    for (const change of paragraph.propertyChanges ?? []) {
      const previous = change.previousFormatting;
      const previousCascade = mergeParagraphFormatting(engine.resolveParagraphStyle(previous?.styleId).paragraphFormatting, previous);
      const before = previousCascade === undefined ? undefined : writableCopy(previousCascade);
      if (before !== undefined) {
        if (previous?.numPr === undefined)
          delete before.numPr;
        if (previous?.preserved !== undefined)
          before.preserved = previous.preserved;
        change.previousFormatting = before;
      }
    }
    if (paragraph.content.length === 0) {
      const markFormatting = materializeRun(paragraph.formatting?.runProperties);
      if (markFormatting !== undefined)
        paragraph.formatting = {
          ...paragraph.formatting,
          runProperties: markFormatting
        };
    }
  }
  return unavailable === undefined ? Result.ok(undefined) : refused(unavailable);
};
var importClipboardStyles = ({
  destination,
  source,
  paragraphs,
  tableStyleIds = [],
  annotationParagraphs = []
}) => {
  const clonedParagraphs = structuredClone([...paragraphs]);
  const clonedAnnotations = structuredClone([...annotationParagraphs]);
  const materialized = materializeClipboardDefaults({
    source,
    destination,
    paragraphs: [...clonedParagraphs, ...clonedAnnotations]
  });
  if (materialized.isErr())
    return materialized;
  const sourceStyles = new Map;
  for (const style of source.package.styles?.styles ?? []) {
    if (sourceStyles.has(style.styleId))
      return refused("The source package contains duplicate style identities.");
    sourceStyles.set(style.styleId, style);
  }
  const styleQueue = [];
  const numberingQueue = [];
  const selectedStyles = new Set;
  const numberingIds = new Set;
  const selectReferences = (key, value) => {
    if (STYLE_REFERENCE_FIELDS.has(key) && typeof value === "string" && !selectedStyles.has(value)) {
      selectedStyles.add(value);
      styleQueue.push(value);
    }
    if (key === "numId" && typeof value === "number" && !numberingIds.has(value)) {
      numberingIds.add(value);
      numberingQueue.push(value);
    }
  };
  for (const paragraph of clonedParagraphs)
    visitReferences(paragraph, selectReferences);
  for (const styleId of tableStyleIds)
    selectReferences("styleId", styleId, {});
  const selectDefinedReferences = (key, value, owner) => {
    if (STYLE_REFERENCE_FIELDS.has(key) && typeof value === "string" && !sourceStyles.has(value))
      return;
    selectReferences(key, value, owner);
  };
  for (const paragraph of clonedAnnotations)
    visitReferences(paragraph, selectDefinedReferences);
  const sourceNums = source.package.numbering?.nums ?? [];
  const sourceAbstracts = source.package.numbering?.abstractNums ?? [];
  const nums = new Map(sourceNums.map((num) => [num.numId, num]));
  const abstracts = new Map(sourceAbstracts.map((abstract) => [abstract.abstractNumId, abstract]));
  if (nums.size !== sourceNums.length || abstracts.size !== sourceAbstracts.length)
    return refused("The source package contains duplicate numbering identities.");
  let styleIndex = 0;
  let numberingIndex = 0;
  while (styleIndex < styleQueue.length || numberingIndex < numberingQueue.length) {
    while (styleIndex < styleQueue.length) {
      const id = styleQueue.at(styleIndex++);
      if (id === undefined)
        return refused("A clipboard style dependency was lost.");
      const style = sourceStyles.get(id);
      if (style === undefined)
        return refused(`The source package does not define clipboard style ${id}.`);
      visitReferences(style, selectReferences);
    }
    while (numberingIndex < numberingQueue.length) {
      const id = numberingQueue.at(numberingIndex++);
      if (id === undefined)
        return refused("A clipboard numbering dependency was lost.");
      const num = nums.get(id);
      if (num === undefined)
        return refused(`The source package does not define clipboard numbering ${id}.`);
      const abstract = abstracts.get(num.abstractNumId);
      if (abstract === undefined)
        return refused("A clipboard numbering instance has no abstract definition.");
      visitReferences(num, selectReferences);
      visitReferences(abstract, selectReferences);
    }
  }
  for (const id of selectedStyles) {
    const ancestors = new Set;
    let ancestor = id;
    while (ancestor !== undefined) {
      if (ancestors.has(ancestor))
        return refused("The source clipboard style inheritance contains a cycle.");
      ancestors.add(ancestor);
      ancestor = sourceStyles.get(ancestor)?.basedOn;
    }
  }
  const occupied = new Set(destination.package.styles?.styles.map(({ styleId }) => styleId));
  const reserved = new Set([...occupied, ...selectedStyles]);
  const styleIds = new Map;
  for (const id of [...selectedStyles].toSorted()) {
    if (!occupied.has(id)) {
      styleIds.set(id, id);
      continue;
    }
    let ordinal = 1;
    let importedId = `${id}_clipboard${ordinal}`;
    while (reserved.has(importedId))
      importedId = `${id}_clipboard${++ordinal}`;
    reserved.add(importedId);
    styleIds.set(id, importedId);
  }
  const remap = (key, value, owner) => {
    if (!STYLE_REFERENCE_FIELDS.has(key) || typeof value !== "string")
      return;
    const mapped = styleIds.get(value);
    if (mapped === undefined)
      panic("A selected clipboard style has no allocated destination identity.");
    Reflect.set(owner, key, mapped);
  };
  const importedStyles = [];
  for (const id of [...selectedStyles].toSorted()) {
    const style = sourceStyles.get(id);
    if (style === undefined)
      return refused("A selected clipboard style has no source definition.");
    const imported = structuredClone(style);
    visitReferences(imported, remap);
    const lowered = lowerSourceTheme({ value: imported, source });
    if (lowered.isErr())
      return lowered;
    if (imported.default === true)
      delete imported.default;
    importedStyles.push(imported);
  }
  for (const paragraph of clonedParagraphs) {
    visitReferences(paragraph, remap);
    const lowered = lowerSourceTheme({ value: paragraph, source });
    if (lowered.isErr())
      return lowered;
  }
  const remapDefined = (key, value, owner) => {
    if (STYLE_REFERENCE_FIELDS.has(key) && typeof value === "string" && !styleIds.has(value))
      return;
    remap(key, value, owner);
  };
  for (const paragraph of clonedAnnotations) {
    visitReferences(paragraph, remapDefined);
    const lowered = lowerSourceTheme({ value: paragraph, source });
    if (lowered.isErr())
      return lowered;
  }
  const prior = destination.package.styles;
  const styles = importedStyles.length === 0 ? prior : {
    ...prior,
    styles: [...prior?.styles ?? [], ...importedStyles]
  };
  return Result.ok({
    styles,
    paragraphs: clonedParagraphs,
    annotationParagraphs: clonedAnnotations,
    styleIds,
    numberingIds
  });
};
export {
  flattenClipboardStyleReferences,
  importClipboardStyles
};
