// src/utils/paragraphFormattingMerge.ts
import { mergeParagraphNumbering } from "@stll/docx-core/model";
import { mergeTextFormatting } from "./textFormattingMerge.js";
var PARAGRAPH_REPLACE_KEYS = [
  "alignment",
  "bidi",
  "kinsoku",
  "autoSpaceDE",
  "autoSpaceDN",
  "overflowPunctuation",
  "spaceBefore",
  "spaceAfter",
  "lineSpacing",
  "lineSpacingRule",
  "snapToGrid",
  "beforeAutospacing",
  "afterAutospacing",
  "spacingExplicit",
  "indentLeft",
  "indentRight",
  "indentFirstLine",
  "hangingIndent",
  "shading",
  "keepNext",
  "keepLines",
  "widowControl",
  "pageBreakBefore",
  "contextualSpacing",
  "outlineLevel",
  "styleId",
  "suppressLineNumbers",
  "suppressAutoHyphens",
  "runInWithNext",
  "numberingStyleIndentOverrides"
];
var paragraphIndentGroups = (formatting) => ({
  left: formatting?.indentLeft !== undefined,
  firstLine: formatting?.indentFirstLine !== undefined || formatting?.hangingIndent !== undefined
});
var copyDefinedParagraphProperty = (target, source, key) => {
  const value = source[key];
  if (value !== undefined) {
    target[key] = value;
  }
};
function mergeParagraphTabStops(inherited, direct) {
  if (direct === undefined) {
    return inherited === undefined ? undefined : [...inherited];
  }
  const stopsByPosition = new Map;
  for (const stop of inherited ?? []) {
    stopsByPosition.set(stop.position, stop);
  }
  for (const stop of direct) {
    stopsByPosition.set(stop.position, stop);
  }
  return [...stopsByPosition.values()].toSorted((a, b) => a.position - b.position);
}
var withoutPreservedMarkup = (formatting) => {
  const {
    preserved: _preserved,
    indentPreservedAttributes: _indentPreservedAttributes,
    spacingPreservedAttributes: _spacingPreservedAttributes,
    ...resolved
  } = formatting;
  return resolved;
};
function mergeParagraphFormatting(target, source) {
  if (!source) {
    return target;
  }
  if (!target) {
    const result = withoutPreservedMarkup(source);
    if (source.tabs !== undefined) {
      result.tabs = [...source.tabs];
    }
    return result;
  }
  const result = withoutPreservedMarkup(target);
  for (const key of PARAGRAPH_REPLACE_KEYS) {
    copyDefinedParagraphProperty(result, source, key);
  }
  if (source.indentFirstLine !== undefined) {
    result.hangingIndent = source.hangingIndent === true;
  }
  const mergedRunProperties = mergeTextFormatting(result.runProperties, source.runProperties);
  if (mergedRunProperties) {
    result.runProperties = mergedRunProperties;
  }
  if (source.borders !== undefined) {
    result.borders = { ...result.borders, ...source.borders };
  }
  const mergedNumbering = mergeParagraphNumbering(result.numPr, source.numPr);
  if (mergedNumbering !== undefined) {
    result.numPr = mergedNumbering;
  }
  if (source.frame !== undefined) {
    result.frame = { ...result.frame, ...source.frame };
  }
  if (source.tabs !== undefined) {
    result.tabs = mergeParagraphTabStops(result.tabs, source.tabs);
  }
  return result;
}
export {
  mergeParagraphFormatting,
  mergeParagraphTabStops,
  paragraphIndentGroups
};
