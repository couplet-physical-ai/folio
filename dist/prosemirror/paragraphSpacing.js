// src/prosemirror/paragraphSpacing.ts
import {
  autospacingMatchesBase,
  hasAutospacingBaseSide,
  setAutospacingBaseValue
} from "./autospacingBase.js";
var DIRECT_PARAGRAPH_SPACING_KEYS = [
  "spaceBefore",
  "spaceAfter",
  "lineSpacing",
  "lineSpacingRule",
  "beforeAutospacing",
  "afterAutospacing"
];
var lineSpacingProvenanceFromSpacing = (spacing) => {
  const hasValue = spacing?.lineSpacing !== undefined;
  const hasRule = spacing?.lineSpacingRule !== undefined;
  if (hasValue && hasRule) {
    return "both";
  }
  if (hasValue) {
    return "value";
  }
  return hasRule ? "rule" : undefined;
};
var lineSpacingProvenance = (attrs) => {
  if (typeof attrs.lineSpacingExplicit === "string") {
    return attrs.lineSpacingExplicit;
  }
  const original = paragraphSpacingFromFormatting(attrs._originalFormatting);
  const originalProvenance = lineSpacingProvenanceFromSpacing(original);
  if (originalProvenance !== undefined || attrs.lineSpacingExplicit !== true) {
    return originalProvenance;
  }
  return lineSpacingProvenanceFromSpacing({
    ...typeof attrs.lineSpacing === "number" ? { lineSpacing: attrs.lineSpacing } : {},
    ...attrs.lineSpacingRule !== undefined ? { lineSpacingRule: attrs.lineSpacingRule } : {}
  });
};
var paragraphSpacingFromFormatting = (formatting) => {
  if (!formatting) {
    return;
  }
  const spacing = {
    ...formatting.spaceBefore !== undefined ? { spaceBefore: formatting.spaceBefore } : {},
    ...formatting.spaceAfter !== undefined ? { spaceAfter: formatting.spaceAfter } : {},
    ...formatting.lineSpacing !== undefined ? { lineSpacing: formatting.lineSpacing } : {},
    ...formatting.lineSpacingRule !== undefined ? { lineSpacingRule: formatting.lineSpacingRule } : {},
    ...formatting.beforeAutospacing !== undefined ? { beforeAutospacing: formatting.beforeAutospacing } : {},
    ...formatting.afterAutospacing !== undefined ? { afterAutospacing: formatting.afterAutospacing } : {}
  };
  return Object.keys(spacing).length > 0 ? spacing : undefined;
};
var directParagraphSpacing = (attrs) => {
  const spacing = paragraphSpacingFromFormatting(attrs._originalFormatting) ?? {};
  const lineProvenance = lineSpacingProvenance(attrs);
  const spaceBefore = attrs.spaceBefore;
  const spaceAfter = attrs.spaceAfter;
  const beforeHasBase = hasAutospacingBaseSide(attrs._autospacingBase, "before");
  const afterHasBase = hasAutospacingBaseSide(attrs._autospacingBase, "after");
  const beforeAutospacingEdited = beforeHasBase ? !autospacingMatchesBase(attrs._autospacingBase, "before", spaceBefore) : spacing.beforeAutospacing === true && attrs._autospacingBase == null;
  const afterAutospacingEdited = afterHasBase ? !autospacingMatchesBase(attrs._autospacingBase, "after", spaceAfter) : spacing.afterAutospacing === true && attrs._autospacingBase == null;
  if (beforeAutospacingEdited) {
    spacing.beforeAutospacing = false;
    if (typeof spaceBefore === "number") {
      spacing.spaceBefore = spaceBefore;
    } else {
      Reflect.deleteProperty(spacing, "spaceBefore");
    }
  }
  if (afterAutospacingEdited) {
    spacing.afterAutospacing = false;
    if (typeof spaceAfter === "number") {
      spacing.spaceAfter = spaceAfter;
    } else {
      Reflect.deleteProperty(spacing, "spaceAfter");
    }
  }
  if (spacing.spaceBefore !== undefined || attrs.spacingExplicit?.before === true) {
    if (typeof spaceBefore === "number") {
      spacing.spaceBefore = spaceBefore;
    } else {
      Reflect.deleteProperty(spacing, "spaceBefore");
    }
  }
  if (spacing.spaceAfter !== undefined || attrs.spacingExplicit?.after === true) {
    if (typeof spaceAfter === "number") {
      spacing.spaceAfter = spaceAfter;
    } else {
      Reflect.deleteProperty(spacing, "spaceAfter");
    }
  }
  if (lineProvenance === "value" || lineProvenance === "both") {
    if (typeof attrs.lineSpacing === "number") {
      spacing.lineSpacing = attrs.lineSpacing;
    } else {
      Reflect.deleteProperty(spacing, "lineSpacing");
    }
  } else {
    Reflect.deleteProperty(spacing, "lineSpacing");
  }
  if (lineProvenance === "rule" || lineProvenance === "both") {
    if (attrs.lineSpacingRule !== undefined) {
      spacing.lineSpacingRule = attrs.lineSpacingRule;
    } else {
      Reflect.deleteProperty(spacing, "lineSpacingRule");
    }
  } else {
    Reflect.deleteProperty(spacing, "lineSpacingRule");
  }
  return Object.keys(spacing).length > 0 ? spacing : undefined;
};
var paragraphSpacingEqual = (left, right) => (left?.spaceBefore ?? null) === (right?.spaceBefore ?? null) && (left?.spaceAfter ?? null) === (right?.spaceAfter ?? null) && (left?.lineSpacing ?? null) === (right?.lineSpacing ?? null) && (left?.lineSpacingRule ?? null) === (right?.lineSpacingRule ?? null) && (left?.beforeAutospacing ?? null) === (right?.beforeAutospacing ?? null) && (left?.afterAutospacing ?? null) === (right?.afterAutospacing ?? null);
var withDirectParagraphSpacing = (formatting, spacing) => {
  const result = { ...formatting };
  for (const key of DIRECT_PARAGRAPH_SPACING_KEYS) {
    Reflect.deleteProperty(result, key);
  }
  Reflect.deleteProperty(result, "spacingExplicit");
  if (spacing) {
    Object.assign(result, spacing);
    const spacingExplicit = {
      ...spacing.spaceBefore !== undefined ? { before: true } : {},
      ...spacing.spaceAfter !== undefined ? { after: true } : {}
    };
    if (Object.keys(spacingExplicit).length > 0) {
      result.spacingExplicit = spacingExplicit;
    }
  }
  return Object.keys(result).length > 0 ? result : undefined;
};
var paragraphSpacingAttrPatch = ({
  direct,
  inherited
}) => {
  const effective = { ...inherited, ...direct };
  const spacingExplicit = {
    ...direct?.spaceBefore !== undefined ? { before: true } : {},
    ...direct?.spaceAfter !== undefined ? { after: true } : {}
  };
  const spacingFromStyle = {
    ...direct?.spaceBefore === undefined && inherited?.spaceBefore !== undefined ? { before: true } : {},
    ...direct?.spaceAfter === undefined && inherited?.spaceAfter !== undefined ? { after: true } : {}
  };
  const autospacingBase = {};
  if (effective.beforeAutospacing === true) {
    setAutospacingBaseValue(autospacingBase, "before", effective.spaceBefore);
  }
  if (effective.afterAutospacing === true) {
    setAutospacingBaseValue(autospacingBase, "after", effective.spaceAfter);
  }
  return {
    spaceBefore: effective.spaceBefore ?? null,
    spaceAfter: effective.spaceAfter ?? null,
    lineSpacing: effective.lineSpacing ?? null,
    lineSpacingRule: effective.lineSpacingRule ?? null,
    lineSpacingExplicit: lineSpacingProvenanceFromSpacing(direct) ?? null,
    spacingExplicit: Object.keys(spacingExplicit).length > 0 ? spacingExplicit : null,
    spacingFromImplicitDefaultStyle: Object.keys(spacingFromStyle).length > 0 ? spacingFromStyle : null,
    _autospacingBase: Object.keys(autospacingBase).length > 0 ? autospacingBase : null
  };
};
export {
  DIRECT_PARAGRAPH_SPACING_KEYS,
  directParagraphSpacing,
  lineSpacingProvenanceFromSpacing,
  paragraphSpacingAttrPatch,
  paragraphSpacingEqual,
  paragraphSpacingFromFormatting,
  withDirectParagraphSpacing
};
