// src/prosemirror/commands/propertyChangeScope.ts
import { isStyleSourcedParagraphNumbering } from "../../internal/paragraphFormattingSerialization.js";
import { resolveShadingFill } from "../../utils/formatToStyle.js";
import { expectParagraphAttrs } from "../attrs/index.js";
import {
  hasListRendering,
  LIST_RENDERING_ATTR_KEYS
} from "../listRenderingAttrs.js";
import { readParagraphNumberingAttr } from "../numberingAttr.js";
import { directParagraphAlignment } from "../paragraphAlignment.js";
import { directionFromBidi } from "../paragraphDirection.js";
import {
  PARAGRAPH_FORMATTING_WRITE_BACK,
  STYLE_RESOLVED_PARAGRAPH_FIELDS
} from "../paragraphFormattingProvenance.js";
import { directParagraphIndentation } from "../paragraphIndentation.js";
import {
  directParagraphSpacing,
  paragraphSpacingAttrPatch,
  paragraphSpacingFromFormatting
} from "../paragraphSpacing.js";
import { sameFormattingValue } from "../runFormattingFromMarks.js";
var hasSerializableParagraphPropertyChange = (changes) => changes?.some(({ info }) => info.provenance !== "suggested") === true;
var removeParagraphPropertyChanges = (changes, shouldRemove) => {
  const remaining = [];
  let removedPrevious;
  let removedAny = false;
  let removingRun = false;
  for (const change of changes) {
    if (shouldRemove(change)) {
      if (!removingRun) {
        removedPrevious = change.previousFormatting;
        removingRun = true;
      }
      removedAny = true;
      continue;
    }
    if (!removingRun) {
      remaining.push(change);
      continue;
    }
    const rebased = { ...change };
    if (removedPrevious === undefined) {
      Reflect.deleteProperty(rebased, "previousFormatting");
    } else {
      rebased.previousFormatting = removedPrevious;
    }
    remaining.push(rebased);
    removedPrevious = undefined;
    removingRun = false;
  }
  if (!removedAny) {
    return { type: "unchanged" };
  }
  if (!removingRun) {
    return { type: "keep-live", remaining };
  }
  return {
    type: "restore-previous",
    remaining,
    previousFormatting: removedPrevious
  };
};
var PPR_CHANGE_SCOPED_ATTR_KEYS = [
  "styleId",
  "numPr",
  "alignment",
  "spaceBefore",
  "spaceAfter",
  "lineSpacing",
  "lineSpacingRule",
  "lineSpacingExplicit",
  "snapToGrid",
  "spacingExplicit",
  "indentLeft",
  "indentRight",
  "indentFirstLine",
  "hangingIndent",
  "borders",
  "shading",
  "tabs",
  "pageBreakBefore",
  "keepNext",
  "keepLines",
  "widowControl",
  "contextualSpacing",
  "outlineLevel",
  "direction",
  "_autospacingBase"
];
var PPR_CHANGE_SCOPED_ATTR_KEY_SET = new Set(PPR_CHANGE_SCOPED_ATTR_KEYS);
var PPR_SPACING_ATTR_KEYS = new Set([
  "spaceBefore",
  "spaceAfter",
  "lineSpacing",
  "lineSpacingRule",
  "lineSpacingExplicit",
  "spacingExplicit",
  "_autospacingBase"
]);
var styleSuppliedParagraphValue = (attrs, key) => {
  if (!STYLE_RESOLVED_ATTR_FIELDS.has(key)) {
    return false;
  }
  const field = key;
  const inherited = attrs._resolvedFormatting?.[field];
  return attrs._originalFormatting?.[field] === undefined && inherited !== undefined && inherited !== null && sameFormattingValue(Reflect.get(attrs, key), inherited);
};
var STYLE_RESOLVED_ATTR_FIELDS = new Set(STYLE_RESOLVED_PARAGRAPH_FIELDS.filter((field) => PARAGRAPH_FORMATTING_WRITE_BACK[field].attr === field));
var paragraphPropertiesSnapshot = (node) => {
  const attrs = expectParagraphAttrs(node);
  const snapshot = {};
  for (const key of PPR_CHANGE_SCOPED_ATTR_KEYS) {
    if (key === "alignment" || key === "indentLeft" || key === "indentRight" || key === "indentFirstLine" || key === "hangingIndent" || PPR_SPACING_ATTR_KEYS.has(key) || key === "numPr" && isStyleSourcedParagraphNumbering(attrs.numPr, attrs.numPrFromStyle)) {
      continue;
    }
    if (styleSuppliedParagraphValue(attrs, key)) {
      continue;
    }
    const value = attrs[key];
    if (value !== null && value !== undefined) {
      snapshot[key] = value;
    }
  }
  const directAlignment = directParagraphAlignment(attrs);
  if (directAlignment !== undefined) {
    snapshot["alignment"] = directAlignment;
  }
  snapshot["numPrFromStyle"] = attrs.numPrFromStyle ?? null;
  if (hasListRendering(attrs)) {
    for (const key of LIST_RENDERING_ATTR_KEYS) {
      const value = attrs[key];
      if (value != null)
        snapshot[key] = value;
    }
  }
  Object.assign(snapshot, directParagraphSpacing(attrs), directParagraphIndentation(attrs));
  return snapshot;
};
var PPR_PARSER_ONLY_KEYS = new Set([
  "bidi",
  "beforeAutospacing",
  "afterAutospacing",
  "runProperties",
  "runInWithNext",
  "frame",
  "suppressLineNumbers",
  "suppressAutoHyphens",
  "numPrFromStyle"
]);
var PPR_CHANGE_SCOPED_FORMATTING_KEYS = [
  "styleId",
  "numPr",
  "alignment",
  "bidi",
  "autoSpaceDE",
  "autoSpaceDN",
  "spaceBefore",
  "spaceAfter",
  "lineSpacing",
  "lineSpacingRule",
  "beforeAutospacing",
  "afterAutospacing",
  "spacingExplicit",
  "indentLeft",
  "indentRight",
  "indentFirstLine",
  "hangingIndent",
  "borders",
  "shading",
  "tabs",
  "pageBreakBefore",
  "keepNext",
  "keepLines",
  "widowControl",
  "contextualSpacing",
  "outlineLevel",
  "frame",
  "suppressLineNumbers",
  "suppressAutoHyphens"
];
function paragraphRejectAttrPatch(previousFormatting, inheritedFormatting) {
  const prev = previousFormatting ?? {};
  const patch = {};
  for (const key of PPR_CHANGE_SCOPED_ATTR_KEYS) {
    if (Object.hasOwn(prev, key)) {
      patch[key] = prev[key] ?? null;
    } else if (STYLE_RESOLVED_ATTR_FIELDS.has(key)) {
      patch[key] = Reflect.get(inheritedFormatting ?? {}, key) ?? null;
    } else {
      patch[key] = null;
    }
  }
  if (!Object.hasOwn(prev, "indentFirstLine") && !Object.hasOwn(prev, "hangingIndent")) {
    patch["hangingIndent"] = inheritedFormatting?.hangingIndent ?? null;
  }
  if (!Object.hasOwn(prev, "alignment")) {
    patch["alignment"] = inheritedFormatting?.alignment ?? null;
  }
  patch["alignmentFromStyle"] = inheritedFormatting?.alignment;
  const directSpacing = paragraphSpacingFromFormatting(prev);
  const inheritedSpacing = paragraphSpacingFromFormatting(inheritedFormatting);
  Object.assign(patch, paragraphSpacingAttrPatch({
    direct: directSpacing,
    inherited: inheritedSpacing
  }));
  if (!Object.hasOwn(prev, "direction")) {
    patch["direction"] = directionFromBidi(prev.bidi);
  }
  for (const [key, value] of Object.entries(prev)) {
    if (PPR_CHANGE_SCOPED_ATTR_KEY_SET.has(key) || PPR_PARSER_ONLY_KEYS.has(key)) {
      continue;
    }
    patch[key] = value ?? null;
  }
  return patch;
}
function paragraphRejectOriginalFormatting(previousFormatting, liveOriginal) {
  const prev = previousFormatting ?? {};
  const result = {};
  for (const key of PPR_CHANGE_SCOPED_FORMATTING_KEYS) {
    const value = Object.hasOwn(prev, key) ? prev[key] : undefined;
    if (value != null) {
      Object.assign(result, { [key]: value });
    }
  }
  const numbering = readParagraphNumberingAttr(prev.numPr);
  if (numbering === null) {
    Reflect.deleteProperty(result, "numPr");
  } else {
    result.numPr = numbering;
  }
  const live = isRecord(liveOriginal) ? liveOriginal : {};
  if (live["runProperties"] != null) {
    Object.assign(result, { runProperties: live["runProperties"] });
  }
  if (live["runInWithNext"] != null) {
    Object.assign(result, { runInWithNext: live["runInWithNext"] });
  }
  if (Object.keys(result).length === 0) {
    return null;
  }
  return result;
}
function tableRejectAttrPatch(previousFormatting) {
  return {
    styleId: previousFormatting?.styleId ?? null,
    width: previousFormatting?.width?.value ?? null,
    widthType: previousFormatting?.width?.type ?? null,
    justification: previousFormatting?.justification ?? null,
    floating: previousFormatting?.floating ?? null,
    cellMargins: previousFormatting?.cellMargins ? cellMarginsToAttr(previousFormatting.cellMargins) : null,
    look: previousFormatting?.look ?? null,
    borders: previousFormatting?.borders ?? null,
    _originalFormatting: previousFormatting ?? null
  };
}
function tablePropertyExceptionsRejectAttrPatch(previousFormatting) {
  return { _tablePropertyExceptions: previousFormatting ?? null };
}
function tableRowRejectAttrPatch(previousFormatting) {
  return {
    height: previousFormatting?.height?.value ?? null,
    heightRule: previousFormatting?.heightRule ?? null,
    isHeader: previousFormatting?.header ?? false,
    hidden: previousFormatting?.hidden ?? null,
    _originalFormatting: previousFormatting ?? null
  };
}
function tableCellRejectAttrPatch(previousFormatting, liveOriginalFormatting) {
  const background = resolveShadingFill(previousFormatting?.shading).replace(/^#/u, "") || null;
  const restoredOriginal = { ...previousFormatting };
  delete restoredOriginal.gridSpan;
  delete restoredOriginal.vMerge;
  if (liveOriginalFormatting?.gridSpan !== undefined) {
    restoredOriginal.gridSpan = liveOriginalFormatting.gridSpan;
  }
  if (liveOriginalFormatting?.vMerge !== undefined) {
    restoredOriginal.vMerge = liveOriginalFormatting.vMerge;
  }
  return {
    width: previousFormatting?.width?.value ?? null,
    widthType: previousFormatting?.width?.type ?? null,
    _authoredWidth: previousFormatting?.width ? {
      value: previousFormatting.width.value,
      type: previousFormatting.width.type
    } : null,
    verticalAlign: previousFormatting?.verticalAlign ?? null,
    _resolvedVerticalAlign: previousFormatting?.verticalAlign ?? null,
    backgroundColor: background,
    _resolvedBackgroundColor: background,
    textDirection: previousFormatting?.textDirection ?? null,
    noWrap: previousFormatting?.noWrap ?? null,
    borders: previousFormatting?.borders ? cellBordersToAttr(previousFormatting.borders) : null,
    margins: previousFormatting?.margins ? cellMarginsToAttr(previousFormatting.margins) : null,
    _originalFormatting: Object.keys(restoredOriginal).length > 0 ? restoredOriginal : null
  };
}
function cellMarginsToAttr(margins) {
  const result = {};
  if (margins.top?.value !== undefined) {
    result.top = margins.top.value;
  }
  if (margins.bottom?.value !== undefined) {
    result.bottom = margins.bottom.value;
  }
  if (margins.left?.value !== undefined) {
    result.left = margins.left.value;
  }
  if (margins.right?.value !== undefined) {
    result.right = margins.right.value;
  }
  return result;
}
function cellBordersToAttr(borders) {
  const result = {};
  if (borders.top) {
    result.top = borders.top;
  }
  if (borders.bottom) {
    result.bottom = borders.bottom;
  }
  if (borders.left) {
    result.left = borders.left;
  }
  if (borders.right) {
    result.right = borders.right;
  }
  return result;
}
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
export {
  PPR_CHANGE_SCOPED_ATTR_KEYS,
  hasSerializableParagraphPropertyChange,
  paragraphPropertiesSnapshot,
  paragraphRejectAttrPatch,
  paragraphRejectOriginalFormatting,
  removeParagraphPropertyChanges,
  tableCellRejectAttrPatch,
  tablePropertyExceptionsRejectAttrPatch,
  tableRejectAttrPatch,
  tableRowRejectAttrPatch
};
