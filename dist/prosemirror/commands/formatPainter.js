// src/prosemirror/commands/formatPainter.ts
import { mergeTextFormatting } from "../../utils/textFormattingMerge.js";
import { expectCharacterStyleMarkAttrs } from "../attrs/index.js";
import {
  withCanonicalCommand
} from "../canonicalCommands.js";
import { canonicalSelectionRanges } from "../canonicalSelectionRange.js";
import { getDocumentStyleResolver } from "../plugins/documentStyleState.js";
import {
  readAuthoredRunFormatting,
  reconcileRunFormattingMarks
} from "../runFormattingReconciliation.js";
import {
  paragraphFormattingForRun,
  paragraphRunStyleContext,
  paragraphRunStyleContextAt,
  resolveEffectiveRunStyleFormatting
} from "../runStyleFormatting.js";
var PAINTABLE_MARK_NAMES = new Set([
  "bold",
  "italic",
  "underline",
  "strike",
  "textColor",
  "highlight",
  "fontSize",
  "fontFamily",
  "superscript",
  "subscript",
  "allCaps",
  "smallCaps",
  "characterSpacing",
  "runShading",
  "runFormattingOverride",
  "emboss",
  "imprint",
  "textShadow",
  "emphasisMark",
  "textOutline",
  "textEffect",
  "characterStyle"
]);
var NON_PAINTABLE_FORMATS = new Set(["rtl", "hidden"]);
function isPaintableMark(mark) {
  const name = mark.type.name;
  return PAINTABLE_MARK_NAMES.has(name) && !NON_PAINTABLE_FORMATS.has(name);
}
function sanitizeOverrideMark(mark) {
  const kept = {};
  let removedExcluded = false;
  for (const [key, value] of Object.entries(mark.attrs)) {
    if (value === null || value === undefined) {
      continue;
    }
    if (NON_PAINTABLE_FORMATS.has(key)) {
      removedExcluded = true;
      continue;
    }
    kept[key] = value;
  }
  for (const provenanceKey of ["_authoredOn", "_authoredOff"]) {
    const properties = kept[provenanceKey];
    if (!Array.isArray(properties)) {
      continue;
    }
    const paintableProperties = properties.filter((property) => typeof property === "string" && !NON_PAINTABLE_FORMATS.has(property));
    if (paintableProperties.length !== properties.length) {
      kept[provenanceKey] = paintableProperties;
      removedExcluded = true;
    }
  }
  if (!removedExcluded) {
    return mark;
  }
  if (Object.keys(kept).length === 0) {
    return null;
  }
  return mark.type.create(kept);
}
var TARGET_RELATIVE_FORMATTING_POLICIES = {
  allCaps: { type: "boolean", override: "allCaps" },
  bold: { type: "boolean", override: "bold" },
  boldCs: {
    type: "boolean",
    override: "boldCs",
    fallback: "bold"
  },
  color: {
    type: "sentinel",
    override: "color",
    inactive: "auto",
    cancellation: { auto: true }
  },
  cs: { type: "boolean", override: "cs" },
  doubleStrike: { type: "boolean", override: "doubleStrike" },
  effect: {
    type: "sentinel",
    override: "effect",
    inactive: "none",
    cancellation: "none"
  },
  emboss: { type: "boolean", override: "emboss" },
  emphasisMark: {
    type: "sentinel",
    override: "emphasisMark",
    inactive: "none",
    cancellation: "none"
  },
  fontFamily: { type: "source-value-required" },
  fontSize: { type: "source-value-required" },
  fontSizeCs: { type: "source-value-required", fallback: "fontSize" },
  highlight: {
    type: "sentinel",
    override: "highlight",
    inactive: "none",
    cancellation: "none"
  },
  imprint: { type: "boolean", override: "imprint" },
  italic: { type: "boolean", override: "italic" },
  italicCs: {
    type: "boolean",
    override: "italicCs",
    fallback: "italic"
  },
  kerning: {
    type: "sentinel",
    override: "kerning",
    inactive: 0,
    cancellation: 0
  },
  outline: { type: "boolean", override: "outline" },
  position: {
    type: "sentinel",
    override: "position",
    inactive: 0,
    cancellation: 0
  },
  scale: {
    type: "sentinel",
    override: "scale",
    inactive: 100,
    cancellation: 100
  },
  shading: {
    type: "sentinel",
    override: "shading",
    inactive: "nil",
    cancellation: { pattern: "nil" },
    projection: "shading"
  },
  shadow: { type: "boolean", override: "shadow" },
  smallCaps: { type: "boolean", override: "smallCaps" },
  spacing: {
    type: "sentinel",
    override: "spacing",
    inactive: 0,
    cancellation: 0
  },
  strike: { type: "boolean", override: "strike" },
  underline: {
    type: "sentinel",
    override: "underline",
    inactive: "none",
    cancellation: { style: "none" },
    projection: "style"
  },
  vertAlign: {
    type: "sentinel",
    override: "vertAlign",
    inactive: "baseline",
    cancellation: "baseline"
  }
};
var PAINTABLE_FORMATTING_KEYS = Object.keys(TARGET_RELATIVE_FORMATTING_POLICIES);
var targetRelativeFormattingPolicy = (key) => TARGET_RELATIVE_FORMATTING_POLICIES[key];
function pickPaintableFormatting(formatting) {
  const result = {};
  if (!formatting) {
    return result;
  }
  for (const key of PAINTABLE_FORMATTING_KEYS) {
    const value = formatting[key];
    if (value !== undefined) {
      Reflect.set(result, key, value);
    }
  }
  return result;
}
function resolveEffectiveFormatting({
  context,
  marks,
  styleResolver
}) {
  const authoredFormatting = readAuthoredRunFormatting({
    context,
    marks,
    styleResolver
  });
  const paragraphFormatting = paragraphFormattingForRun({
    context,
    marks
  });
  const inheritedFormatting = resolveEffectiveRunStyleFormatting({
    marks,
    paragraphFormatting,
    styleResolver
  });
  const effectiveFormatting = mergeTextFormatting(inheritedFormatting, authoredFormatting) ?? {};
  if (authoredFormatting.shading?.pattern === "nil") {
    effectiveFormatting.shading = authoredFormatting.shading;
  }
  if (authoredFormatting.underline?.style === "none") {
    effectiveFormatting.underline = authoredFormatting.underline;
  }
  return pickPaintableFormatting(effectiveFormatting);
}
function resolveCopiedStyleFormatting({
  context,
  marks,
  styleResolver
}) {
  const hasCharacterStyle = marks.some((mark) => mark.type.name === "characterStyle");
  if (hasCharacterStyle && !styleResolver) {
    return null;
  }
  const paragraphFormatting = paragraphFormattingForRun({ context, marks });
  return pickPaintableFormatting(resolveEffectiveRunStyleFormatting({
    marks,
    paragraphFormatting,
    styleResolver
  }));
}
function sameFormattingValue(left, right) {
  if (Object.is(left, right)) {
    return true;
  }
  if (left === null || right === null || typeof left !== "object" || typeof right !== "object") {
    return false;
  }
  if (Array.isArray(left) || Array.isArray(right)) {
    return Array.isArray(left) && Array.isArray(right) && left.length === right.length && left.every((value, index) => sameFormattingValue(value, right.at(index)));
  }
  const leftEntries = Object.entries(left);
  const rightKeys = Object.keys(right);
  return leftEntries.length === rightKeys.length && leftEntries.every(([property, value]) => Object.hasOwn(right, property) && sameFormattingValue(value, Reflect.get(right, property)));
}
function policyValue(formatting, key, policy) {
  const own = formatting[key];
  const value = own ?? (policy.type !== "sentinel" ? formatting[policy.fallback ?? key] : own);
  if (policy.type !== "sentinel") {
    return value;
  }
  if (policy.projection === "style") {
    return typeof value === "object" && value !== null ? Reflect.get(value, "style") : undefined;
  }
  if (policy.projection === "shading") {
    if (typeof value !== "object" || value === null) {
      return;
    }
    return Reflect.get(value, "pattern") === "nil" ? "nil" : value;
  }
  if (key === "color") {
    return typeof value === "object" && value !== null && Reflect.get(value, "auto") === true ? "auto" : value;
  }
  return value;
}
function targetRelativeAuthoredFormatting({
  captured,
  context,
  styleResolver
}) {
  const targetStyleFormatting = resolveCopiedStyleFormatting({
    context,
    marks: captured.marks,
    styleResolver
  });
  if (!targetStyleFormatting) {
    return null;
  }
  const targetRelativeFormatting = {};
  for (const key of PAINTABLE_FORMATTING_KEYS) {
    const policy = targetRelativeFormattingPolicy(key);
    const sourceValue = policyValue(captured.effectiveFormatting, key, policy);
    const targetValue = policyValue(targetStyleFormatting, key, policy);
    if ((key === "boldCs" || key === "italicCs" || key === "fontSizeCs") && captured.effectiveFormatting[key] === undefined && targetStyleFormatting[key] === undefined) {
      continue;
    }
    if (policy.type === "source-value-required") {
      if (sourceValue === undefined && targetValue !== undefined) {
        return null;
      }
      if (sourceValue !== undefined && !sameFormattingValue(sourceValue, targetValue)) {
        Reflect.set(targetRelativeFormatting, key, sourceValue);
      }
      continue;
    }
    if (policy.type === "boolean") {
      const sourceIsOn = sourceValue === true;
      if (sourceIsOn !== (targetValue === true)) {
        Reflect.set(targetRelativeFormatting, policy.override, sourceIsOn);
      }
      continue;
    }
    const sourceIsInactive = sourceValue === undefined || sourceValue === policy.inactive;
    const targetIsInactive = targetValue === undefined || targetValue === policy.inactive;
    if (sourceIsInactive) {
      if (!targetIsInactive) {
        Reflect.set(targetRelativeFormatting, policy.override, captured.effectiveFormatting[key] ?? policy.cancellation);
      }
      continue;
    }
    if (!sameFormattingValue(sourceValue, targetValue)) {
      const formattingValue = captured.effectiveFormatting[key];
      if (formattingValue === undefined) {
        return null;
      }
      Reflect.set(targetRelativeFormatting, policy.override, formattingValue);
    }
  }
  const characterStyle = captured.marks.find((mark) => mark.type.name === "characterStyle");
  const characterStyleId = characterStyle ? expectCharacterStyleMarkAttrs(characterStyle).styleId : undefined;
  return {
    ...targetRelativeFormatting,
    ...characterStyleId !== undefined ? { styleId: characterStyleId } : {}
  };
}
function materializeTargetRelativeMarks({
  captured,
  context,
  node,
  styleResolver
}) {
  const authoredFormatting = targetRelativeAuthoredFormatting({
    captured,
    context,
    styleResolver
  });
  if (!authoredFormatting) {
    return null;
  }
  return reconcileRunFormattingMarks({
    authoredFormatting,
    context,
    node,
    styleResolver
  }).filter(isPaintableMark);
}
function firstTextFormatting(state, from, to) {
  let formatting = null;
  state.doc.nodesBetween(from, to, (node, position) => {
    if (formatting) {
      return false;
    }
    if (node.isText) {
      formatting = { marks: node.marks, position: state.doc.resolve(position) };
      return false;
    }
    return true;
  });
  return formatting;
}
function captureFormatMarks(state) {
  const { empty, $from, from, to } = state.selection;
  const firstText = empty ? null : firstTextFormatting(state, from, to);
  const source = empty ? state.storedMarks ?? $from.marks() : firstText?.marks ?? [];
  const captured = [];
  for (const mark of source) {
    if (!isPaintableMark(mark)) {
      continue;
    }
    if (mark.type.name === "runFormattingOverride") {
      const sanitized = sanitizeOverrideMark(mark);
      if (sanitized) {
        captured.push(sanitized);
      }
      continue;
    }
    captured.push(mark);
  }
  const styleResolver = getDocumentStyleResolver(state);
  const context = paragraphRunStyleContextAt({
    doc: state.doc,
    pos: (firstText?.position ?? $from).pos,
    styleResolver
  });
  return {
    effectiveFormatting: resolveEffectiveFormatting({
      context,
      marks: captured,
      styleResolver
    }),
    marks: captured,
    type: "capturedTextFormatting"
  };
}
function targetParagraphSegments(state, from, to, styleResolver) {
  const segments = [];
  state.doc.nodesBetween(from, to, (node, position) => {
    if (node.type.name !== "paragraph") {
      return true;
    }
    const contentFrom = position + 1;
    const segmentFrom = Math.max(from, contentFrom);
    const segmentTo = Math.min(to, contentFrom + node.content.size);
    if (segmentTo > segmentFrom) {
      segments.push({
        context: paragraphRunStyleContext(node, styleResolver),
        from: segmentFrom,
        to: segmentTo
      });
    }
    return false;
  });
  return segments;
}
var PAINT_RESET = {
  ...Object.fromEntries(PAINTABLE_FORMATTING_KEYS.map((key) => [key, null])),
  styleId: null
};
function canonicalFormatPaint(captured, state) {
  if (state.selection.empty || captured?.type !== "capturedTextFormatting") {
    return [];
  }
  const styleResolver = getDocumentStyleResolver(state);
  const intents = [];
  for (const range of canonicalSelectionRanges(state)) {
    for (const { context, from, to } of targetParagraphSegments(state, range.from, range.to, styleResolver)) {
      const authored = targetRelativeAuthoredFormatting({
        captured,
        context,
        styleResolver
      });
      if (!authored)
        return [];
      intents.push({
        type: "formatRun",
        from,
        to,
        patch: { ...PAINT_RESET, ...authored }
      });
    }
  }
  return intents;
}
function applyFormatMarks(captured) {
  const paint = (state, dispatch) => {
    const { from, to, empty } = state.selection;
    if (empty || captured?.type !== "capturedTextFormatting") {
      return false;
    }
    const styleResolver = getDocumentStyleResolver(state);
    const segments = targetParagraphSegments(state, from, to, styleResolver);
    const node = state.schema.text("format-painter");
    const targetMarks = segments.map((segment) => materializeTargetRelativeMarks({
      captured,
      context: segment.context,
      node,
      styleResolver
    }));
    if (segments.length === 0 || targetMarks.some((marks) => marks === null)) {
      return false;
    }
    if (!dispatch) {
      return true;
    }
    let tr = state.tr;
    for (const name of PAINTABLE_MARK_NAMES) {
      const markType = state.schema.marks[name];
      if (markType) {
        tr = tr.removeMark(from, to, markType);
      }
    }
    for (const [index, segment] of segments.entries()) {
      const marks = targetMarks[index];
      if (!marks) {
        continue;
      }
      for (const mark of marks) {
        tr = tr.addMark(segment.from, segment.to, mark);
      }
    }
    dispatch(tr.scrollIntoView());
    return true;
  };
  return withCanonicalCommand(paint, (state) => canonicalFormatPaint(captured, state));
}
export {
  PAINTABLE_MARK_NAMES,
  applyFormatMarks,
  captureFormatMarks
};
